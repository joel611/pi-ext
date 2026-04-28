# pi-start

A start-screen extension for the [pi coding agent](https://github.com/mariozechner/pi). Replaces the default header with a branded splash screen until the first user message is sent.

## What it does

- **On session start** — renders a splash screen with:
  - A large ASCII **π** art block on the left
  - Version info, update reminder, and quick-reference commands on the right
- **On first input** — automatically dismisses itself and restores the default header

## Preview

```
  ████████████     π  pi coding agent
  ████████████     ─────────────────────────────────
  ████    ████
  ████    ████     Version   v0.x.x
  ████████    ████
  ████████    ████ ⬆ Keep up to date:
  ████        ████   bun add -g @mariozechner/pi-coding-agent
  ████        ████
                   ─────────────────────────────────
                   Quick commands
                     /model     switch model          Ctrl+P
                     /compact   compact conversation
                     /settings  open settings
                     /help      show all commands
                   ─────────────────────────────────
```

## Install

Drop this folder into your pi extensions directory (e.g. `~/.pi/agent/extensions/`) or load it directly:

```bash
pi -e extensions/pi-start/index.ts
```

## Dev

```bash
# load with system extensions
pi -e extensions/pi-start/index.ts

# load only this extension
pi -ne -e extensions/pi-start/index.ts
```
