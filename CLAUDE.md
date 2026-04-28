
## Project

This project develops an **extension for the pi coding agent**. Before writing any extension code, read the relevant docs in `@mariozechner/pi-coding-agent` to understand the pi extension API, conventions, and available hooks. Key files to read first:

All docs are under `node_modules/@mariozechner/pi-coding-agent/docs/`:
- `extensions.md` — **START HERE** for extension API: tools, hooks, commands, lifecycle events
- `tui.md` — TUI components for rendering custom UI in extensions
- `sdk.md` — programmatic/embedded access to pi agent capabilities
- `rpc.md` — headless JSON protocol over stdin/stdout for embedding pi
- `compaction.md` — auto-compaction and branch summarization internals
- `custom-provider.md` — register custom model providers (proxies, OAuth, custom APIs)
- `development.md` — pi-mono repo setup for contributing to pi itself
- `json.md` — JSON event stream mode (`pi --mode json`) for external tool integration
- `keybindings.md` — customize keyboard shortcuts via `~/.pi/agent/keybindings.json`
- `models.md` — add custom models (Ollama, vLLM, LM Studio) via `~/.pi/agent/models.json`
- `packages.md` — bundle/share extensions, skills, themes via npm or git
- `prompt-templates.md` — create `/name` slash-invocable prompt templates
- `providers.md` — configure API key and OAuth providers
- `session.md` — JSONL session file format and tree structure internals
- `settings.md` — global (`~/.pi/agent/settings.json`) and project (`.pi/settings.json`) config
- `shell-aliases.md` — enable shell aliases in pi's non-interactive bash
- `skills.md` — create on-demand agent capability packages (Agent Skills standard)
- `terminal-setup.md` — Kitty keyboard protocol config per terminal
- `termux.md` — Android/Termux setup
- `themes.md` — JSON color themes for the TUI
- `tree.md` — `/tree` command for session history navigation
- `windows.md` — Windows bash shell setup

## Scripts

- `bun run fetch-docs` — Download the latest pi-coding-agent docs.

## General

Default to using Bun instead of Node.js.


## Development and testing
```bash
pi -e src/extensions/pi-start/index.ts

pi -ne -e src/extensions/pi-start/index.ts  # disable system extension and only load single extensions
```
