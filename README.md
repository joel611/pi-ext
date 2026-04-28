# pi-ext

A collection of extensions for the [pi coding agent](https://github.com/mariozechner/pi).

## Extensions

| Extension | Description |
|-----------|-------------|
| [`pi-clawd`](extensions/pi-clawd) | [Clawd on Desk](https://github.com/rullerzhou-afk/clawd-on-desk) integration — desktop pet reacts to pi work in real time |

## Install

Install the whole pack via `pi install`:

```bash
pi install git:github.com/joel611/pi-ext
```

Or try a single extension without installing:

```bash
pi -e extensions/pi-clawd/index.ts
```

## Development

```bash
bun install
```

To test an extension:

```bash
pi -ne -e extensions/pi-clawd/index.ts
```

See the [pi extensions docs](https://shittycodingagent.ai/docs/extensions) for the full API.
