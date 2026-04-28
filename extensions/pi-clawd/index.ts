/**
 * pi-clawd — Clawd on Desk integration for pi coding agent
 *
 * Sends pi session/agent lifecycle events to Clawd on Desk so the desktop pet
 * reacts to pi work in real time. No hooks or external files needed — the
 * extension talks directly to Clawd's local HTTP server.
 *
 * Events mapped:
 *   session_start          → idle
 *   input (user prompt)    → thinking
 *   agent_start            → thinking
 *   turn_start             → thinking
 *   tool_execution_start   → working  (with tool_name)
 *   tool_execution_end     → working  (with tool_name)
 *   tool_result (error)    → error
 *   agent_end              → attention (if tools used) or idle
 *   session_shutdown       → sleeping
 *
 * Commands:
 *   /clawd        Show connection status
 *   /clawd on     Enable state reporting
 *   /clawd off    Disable state reporting
 */

import type { ExtensionAPI, ExtensionContext } from "@mariozechner/pi-coding-agent";
import * as http from "node:http";
import * as path from "node:path";

// ─── Clawd server discovery ─────────────────────────────────────────────────

const CLAWD_PORTS = [23333, 23334, 23335, 23336, 23337];
const CLAWD_TIMEOUT_MS = 100;
const CLAWD_HEADER = "x-clawd-server";
const CLAWD_SERVER_ID = "clawd-on-desk";

interface ClawdStatus {
  connected: boolean;
  port: number | null;
  lastError: string | null;
}

function probePort(port: number): Promise<boolean> {
  return new Promise((resolve) => {
    const req = http.get(
      { hostname: "127.0.0.1", port, path: "/state", timeout: CLAWD_TIMEOUT_MS },
      (res) => {
        let body = "";
        res.setEncoding("utf8");
        res.on("data", (chunk) => {
          if (body.length < 256) body += chunk;
        });
        res.on("end", () => {
          const header = res.headers["x-clawd-server"];
          const headerValue = Array.isArray(header) ? header[0] : header;
          if (headerValue === CLAWD_SERVER_ID) {
            resolve(true);
            return;
          }
          try {
            const data = JSON.parse(body);
            resolve(data && data.app === CLAWD_SERVER_ID);
          } catch {
            resolve(false);
          }
        });
      }
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function discoverClawdPort(): Promise<number | null> {
  for (const port of CLAWD_PORTS) {
    if (await probePort(port)) return port;
  }
  return null;
}

// ─── State payload builder ──────────────────────────────────────────────────

type ClawdState =
  | "idle"
  | "thinking"
  | "working"
  | "error"
  | "attention"
  | "sleeping"
  | "notification"
  | "sweeping";

interface StatePayload {
  state: ClawdState;
  session_id: string;
  event: string;
  agent_id: string;
  cwd: string;
  source_pid: number;
  tool_name?: string;
  headless?: boolean;
}

function buildPayload(
  state: ClawdState,
  event: string,
  ctx: ExtensionContext,
  options?: { toolName?: string }
): StatePayload {
  const sessionFile = ctx.sessionManager.getSessionFile();
  const sessionId = sessionFile
    ? path.basename(sessionFile, ".jsonl")
    : "default";

  return {
    state,
    session_id: sessionId,
    event,
    agent_id: "pi",
    cwd: ctx.cwd,
    source_pid: process.pid,
    ...(options?.toolName ? { tool_name: options.toolName } : {}),
  };
}

// ─── HTTP POST to Clawd ─────────────────────────────────────────────────────

function postState(port: number, payload: StatePayload): Promise<boolean> {
  return new Promise((resolve) => {
    const body = JSON.stringify(payload);
    const req = http.request(
      {
        hostname: "127.0.0.1",
        port,
        path: "/state",
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
        },
        timeout: CLAWD_TIMEOUT_MS,
      },
      (res) => {
        const header = res.headers["x-clawd-server"];
        const headerValue = Array.isArray(header) ? header[0] : header;
        res.resume();
        resolve(headerValue === CLAWD_SERVER_ID);
      }
    );
    req.on("error", () => resolve(false));
    req.on("timeout", () => {
      req.destroy();
      resolve(false);
    });
    req.end(body);
  });
}

// ─── Extension ──────────────────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
  let enabled = true;
  let status: ClawdStatus = { connected: false, port: null, lastError: null };
  let currentPort: number | null = null;
  let hadToolUseThisAgent = false;

  async function refreshConnection(): Promise<void> {
    const port = await discoverClawdPort();
    if (port) {
      status = { connected: true, port, lastError: null };
      currentPort = port;
    } else {
      status = { connected: false, port: null, lastError: "Clawd not running on any port" };
      currentPort = null;
    }
  }

  async function sendState(
    state: ClawdState,
    event: string,
    ctx: ExtensionContext,
    options?: { toolName?: string }
  ): Promise<void> {
    if (!enabled) return;
    if (!currentPort) {
      await refreshConnection();
      if (!currentPort) return;
    }

    const payload = buildPayload(state, event, ctx, options);
    const ok = await postState(currentPort, payload);
    if (!ok) {
      // Port may have changed — try rediscovery once
      await refreshConnection();
      if (currentPort) {
        await postState(currentPort, payload);
      }
    }
  }

  // ── Lifecycle events ─────────────────────────────────────────────────────

  pi.on("session_start", async (_event, ctx) => {
    hadToolUseThisAgent = false;
    await refreshConnection();
    await sendState("idle", "SessionStart", ctx);
  });

  pi.on("session_shutdown", async (_event, ctx) => {
    await sendState("sleeping", "SessionEnd", ctx);
  });

  pi.on("input", async (_event, ctx) => {
    hadToolUseThisAgent = false;
    await sendState("thinking", "UserPromptSubmit", ctx);
    return { action: "continue" };
  });

  pi.on("agent_start", async (_event, ctx) => {
    hadToolUseThisAgent = false;
    await sendState("thinking", "UserPromptSubmit", ctx);
  });

  pi.on("turn_start", async (_event, ctx) => {
    await sendState("thinking", "UserPromptSubmit", ctx);
  });

  pi.on("tool_execution_start", async (event, ctx) => {
    hadToolUseThisAgent = true;
    await sendState("working", "PreToolUse", ctx, {
      toolName: event.toolName,
    });
  });

  pi.on("tool_execution_end", async (event, ctx) => {
    await sendState("working", "PostToolUse", ctx, {
      toolName: event.toolName,
    });
  });

  pi.on("tool_result", async (event, ctx) => {
    if (event.isError) {
      await sendState("error", "PostToolUseFailure", ctx, {
        toolName: event.toolName,
      });
    }
  });

  pi.on("agent_end", async (_event, ctx) => {
    const state = hadToolUseThisAgent ? "attention" : "idle";
    const event = hadToolUseThisAgent ? "Stop" : "SessionEnd";
    await sendState(state, event, ctx);
    hadToolUseThisAgent = false;
  });

  // ── Commands ─────────────────────────────────────────────────────────────

  pi.registerCommand("clawd", {
    description: "Check or toggle Clawd on Desk integration: /clawd [on|off]",
    handler: async (args, ctx) => {
      const arg = args.trim().toLowerCase();

      if (arg === "on") {
        enabled = true;
        await refreshConnection();
        ctx.ui.notify(
          status.connected
            ? `Clawd connected on port ${status.port}`
            : "Clawd reporting enabled (not currently connected)",
          status.connected ? "info" : "warning"
        );
        return;
      }

      if (arg === "off") {
        enabled = false;
        ctx.ui.notify("Clawd reporting disabled", "info");
        return;
      }

      // Status report
      await refreshConnection();
      const lines = [
        `Status: ${status.connected ? "Connected" : "Disconnected"}`,
        status.port ? `Port: ${status.port}` : "Port: —",
        `Reporting: ${enabled ? "enabled" : "disabled"}`,
      ];
      if (status.lastError) {
        lines.push(`Last error: ${status.lastError}`);
      }
      ctx.ui.notify(lines.join("\n"), status.connected ? "info" : "warning");
    },
  });
}
