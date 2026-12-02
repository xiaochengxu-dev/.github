# xiaochengxu-dev

<sub>[中文](./README.md) · **English**</sub>

A small family of self-contained desktop-class apps — *匣* (xiá, "case") — plus the Windows shell built specifically to run them.

One static codebase, three shapes: a PWA in the browser; a frameless, instant-on desktop app once installed into XShell, able to read and write local folders; and a localStorage fallback when opened over `file://`.

<img src="./assets/xshell-panel-dark.png" width="800" alt="The XShell panel: Install app, XShell test bench, XDrive, XNote and XPlayer, with the status bar reading “4 apps · 2 running” and XShell v0.3.0">

## The apps

| Product | Repo | Primary language | Live | In one line |
| --- | --- | --- | --- | --- |
| XNote | [`markdown-editor`](https://github.com/xiaochengxu-dev/markdown-editor) | JavaScript | [markdown.xiaochengxu.dev](https://markdown.xiaochengxu.dev) | Local-first Markdown editor: no login, no build step |
| XDrive | [`netdisk`](https://github.com/xiaochengxu-dev/netdisk) | Go + JavaScript | [netdisk.xiaochengxu.dev](https://netdisk.xiaochengxu.dev) | Personal cloud drive: single-binary Go server (stdlib only) + an Explorer-style UI; backends for local disk / SeaweedFS / Tencent COS |
| XPlayer | [`music-player`](https://github.com/xiaochengxu-dev/music-player) | JavaScript | — | Music player with desktop lyrics; sources governed in three tiers (L1 bundled / L2 local-private / L3 remote) |
| XShell | [`XShell`](https://github.com/xiaochengxu-dev/XShell) | Rust | — | Windows host: remote PWAs + a cross-origin capability bridge + tray launcher |
| XUI | [`ui`](https://github.com/xiaochengxu-dev/ui) | JavaScript | [ui.xiaochengxu.dev](https://ui.xiaochengxu.dev) | High-density desktop / web design system: 21 component families, 2 themes × 6 skins × 3 densities × 3 motion levels |
| webhook | [`webhook`](https://github.com/xiaochengxu-dev/webhook) | Shell | [webhook.xiaochengxu.dev](https://webhook.xiaochengxu.dev) | push to main → gates + atomic swap + public self-check |

Here is what the four installed apps actually look like (the same Markdown editor — in the browser and inside the shell it is one codebase):

<img src="./assets/xnote-dark.png" width="640" alt="XNote running in the browser (dark theme)">

## The foundation: what XShell actually governs

Classic Windows software asks for too much — it writes registry keys everywhere and leaves junk behind on uninstall. XShell moves the iOS / Android model to the desktop: an app is just a remote PWA, and the shell registers it, grants capabilities, mints session credentials, validates every call, then cleans up on demand.

The shell bundles no apps and signs no code. It offers exactly four things:

| Capability | What it means |
| --- | --- |
| Install = one record | Only URL-loaded remote PWAs; there is no local package |
| Permission = declared ceiling + user approval | `x_shell.permissions` in the manifest is the ceiling; an approval can never exceed it |
| Session = a fresh token per window | The token answers "who are you" and carries no authority |
| Uninstall = zero residue | revoke session → wipe the WebView2 partition → delete the private dir → drop the record |

Stack: Rust + `tao` / `wry` / `tray-icon` + WebView2 + SQLite. v0.2 added media, overlays, events and global hotkeys; v0.3 added policy-constrained `net.fetch` / `net.download` (type approval, resume, multi-connection, five-stage sha256 checks).

## Shared conventions

- **An app is a static site — zero build, zero external dependencies.** No CDN, no telemetry; XUI and icons are all local. The gate you run locally is the exact command the release pipeline runs.
- **Data lives only under the shell's Data Root.** Private `apps/<app_id>/data`, opt-in shared `shared/<slug>/`, audit logs `audit/*.jsonl`; the shell's own config is decoupled from the Data Root at `%APPDATA%\XShell\config.json`.
- **No permission you don't need.** The approval page states the cost of declining, and failures must be loud: an error code plus an alternative path, never a fake success.
- **`push` to main is a release.** These repos are public, so every commit goes live. The pipeline catches what it can, but it is no substitute for the red lines.
- **Docs are the source of truth.** When the implementation drifts, write the deviation back into the design doc instead of letting the doc rot.

## Status

A personal project. Design docs and their deviation logs are maintained in each repo's `docs/`. `markdown-editor`, `XShell` and `ui` are MIT.
