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

// ─── Right panel ─────────────────────────────────────────────────────────────

function getRightLines(theme: Theme): string[] {
  const t = (s: string) => theme.fg("text", s);
  const a = (s: string) => theme.fg("accent", s);
  const m = (s: string) => theme.fg("muted", s);
  const d = (s: string) => theme.fg("dim", s);
  const ok = (s: string) => theme.fg("success", s);
  const warn = (s: string) => theme.fg("warning", s);
  const hr = d("─────────────────────────────────");

  return [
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
    hr,
  ];
}

// ─── Render helper ────────────────────────────────────────────────────────────

function renderStartScreen(theme: Theme, width: number): string[] {
  const piArt = getPiArt(theme);
  const rightLines = getRightLines(theme);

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

  function showStartScreen(ctx: ExtensionContext) {
    headerActive = true;
    ctx.ui.setHeader((_tui, theme) => ({
      render: (width: number) => renderStartScreen(theme, width),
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
    showStartScreen(ctx);
  });

  // Dismiss on first user message — let the message continue to the agent
  pi.on("input", async (_event, ctx) => {
    restoreDefaultHeader(ctx);
    return { action: "continue" };
  });
}
