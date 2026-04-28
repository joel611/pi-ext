/**
 * pi-start — Start Screen Extension
 *
 * Replaces the built-in keybinding-hints header with a splash screen showing:
 *   • A big ASCII π symbol on the left (8 rows)
 *   • Version info, update reminder, and quick commands on the right
 *
 * The splash stays visible until the user sends their first message,
 * at which point the default header (shortcut hints) is restored.
 */

import type { ExtensionAPI, ExtensionContext, Theme } from "@mariozechner/pi-coding-agent";
import { VERSION } from "@mariozechner/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@mariozechner/pi-tui";
import * as path from "node:path";

// ─── ASCII Pi arti ────────────────────────────────────────────────────
//   ████████████
//   ████████████
//   ████    ████
//   ████    ████
//   ████████    ████
//   ████████    ████
//   ████        ████
//   ████        ████

function getPiArt(theme: Theme): string[] {
  const p = (s: string) => theme.fg("text", s);
  const __ = " ";

  const row1 = __.repeat(2) + p("████████████");
  const row2 = __.repeat(2) + p("████") + __.repeat(4) + p("████");
  const row3 = __.repeat(2) + p("████████") + __.repeat(4) + p("████");
  const row4 = __.repeat(2) + p("████") + __.repeat(8) + p("████");

  return [row1, row1, row2, row2, row3, row3, row4, row4];
}

// ─── Installed extensions ────────────────────────────────────────────────────

function getExtensionNames(pi: ExtensionAPI): string[] {
  const names = new Set<string>();

  for (const cmd of pi.getCommands()) {
    if (cmd.source === "extension" && cmd.sourceInfo?.path) {
      names.add(extensionPathToName(cmd.sourceInfo.path));
    }
  }

  for (const tool of pi.getAllTools()) {
    const src = tool.sourceInfo?.source;
    if (src && src !== "builtin" && src !== "sdk" && tool.sourceInfo?.path) {
      names.add(extensionPathToName(tool.sourceInfo.path));
    }
  }

  return Array.from(names).sort();
}

function extensionPathToName(filePath: string): string {
  const base = path.basename(filePath, ".ts");
  if (base === "index") {
    return path.basename(path.dirname(filePath));
  }
  return base;
}

// ─── Right panel ─────────────────────────────────────────────────────────────

function getRightLines(theme: Theme, extNames: string[]): string[] {
  const t = (s: string) => theme.fg("text", s);
  const a = (s: string) => theme.fg("accent", s);
  const m = (s: string) => theme.fg("muted", s);
  const d = (s: string) => theme.fg("dim", s);
  const ok = (s: string) => theme.fg("success", s);
  const warn = (s: string) => theme.fg("warning", s);
  const hr = d("─────────────────────────────────");

  const lines: string[] = [
    a(theme.bold("π  pi coding agent")),
    hr,
    "",
    t("Version  ") + ok(`v${VERSION}`),
    "",
    warn("⬆ Keep up to date:"),
    d("  bun add -g @mariozechner/pi-coding-agent"),
    "",
    hr,
    m("Quick commands"),
    d("  /model     ") + t("switch model         ") + d("Ctrl+P"),
    d("  /compact   ") + t("compact conversation"),
    d("  /settings  ") + t("open settings"),
    d("  /help      ") + t("show all commands"),
  ];

  if (extNames.length > 0) {
    lines.push(hr);
    lines.push(m("Extensions") + ok(`  (${extNames.length})`));
    for (const name of extNames) {
      lines.push(d("  • ") + t(name));
    }
  }

  lines.push(hr);
  return lines;
}

// ─── Render helper ────────────────────────────────────────────────────────────

function renderStartScreen(theme: Theme, width: number, extNames: string[]): string[] {
  const piArt = getPiArt(theme);
  const rightLines = getRightLines(theme, extNames);

  const piWidth = piArt.reduce((max, line) => Math.max(max, visibleWidth(line)), 0);
  const gap = 4;
  const rightWidth = Math.max(0, width - piWidth - gap);

  const totalRows = Math.max(piArt.length, rightLines.length);
  const lines: string[] = [""];  // one blank line above

  for (let i = 0; i < totalRows; i++) {
    const leftRaw = piArt[i] ?? "";
    const rightRaw = rightLines[i] ?? "";

    const leftPad = " ".repeat(Math.max(0, piWidth - visibleWidth(leftRaw)));
    const spacer = " ".repeat(gap);
    const right = rightWidth > 0 ? truncateToWidth(rightRaw, rightWidth) : "";

    lines.push(truncateToWidth(leftRaw + leftPad + spacer + right, width));
  }

  lines.push("");  // one blank line below

  return lines;
}

// ─── Extension entry point ───────────────────────────────────────────────────

export default function (pi: ExtensionAPI) {
  // Track whether our custom header is currently active
  let headerActive = false;

  function showStartScreen(ctx: ExtensionContext, extNames: string[]) {
    headerActive = true;
    ctx.ui.setHeader((_tui, theme) => ({
      render: (width: number) => renderStartScreen(theme, width, extNames),
      invalidate() { },
    }));
  }

  function restoreDefaultHeader(ctx: ExtensionContext) {
    if (!headerActive) return;
    headerActive = false;
    ctx.ui.setHeader(undefined);
  }

  // Show on initial session load
  pi.on("session_start", async (_event, ctx) => {
    if (!ctx.hasUI) return;
    const extNames = getExtensionNames(pi);
    showStartScreen(ctx, extNames);
  });

  // Dismiss on first user message — let the message continue to the agent
  pi.on("input", async (_event, ctx) => {
    restoreDefaultHeader(ctx);
    return { action: "continue" };
  });
}
