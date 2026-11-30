---
title: Changelog
description: Recent TermPilot release notes synchronized with CHANGELOG.md.
---

# Changelog

This page summarizes the three most recent releases. Full release history is available in [CHANGELOG.md](https://github.com/xy200303/termpilot/blob/main/CHANGELOG.md). Release binaries are not code-signed.

## 0.11.0

- Redesigned the sidebar into a 3-column layout (permanent narrow activity rail + collapsible drawer covering Connections, Remote Files and Agent Hub), with custom folder groups, context-menu group assignment, connection cloning and compact window count pills.
- Added one-click host privacy masking across the connection list, tab bar and status bar, plus automatic username deduplication and port badges for multi-port hosts.
- Merged the top window drag strip into a unified 40px title-tab bar with a quick-open connection menu, middle-click tab close and a Back-to-Terminal button in the remote file editor.
- Added a dedicated stateless `/api` loopback interface (`/api/status`, `/api/tools`, `/api/schema`, `/api/call`) returning structured `data` for the `termpilot` CLI and SDKs, while keeping `/mcp` strictly for standard Streamable HTTP MCP.
- Deferred `node-pty` and serial native module loading until first use and minified main/preload bundles, shrinking the main bundle from 1145 KB to 630 KB and file-tree icon data from 1171 KB to 171 KB.
- Fixed missing password input in the embedded RDP form, inaccurate status bar text for desktop/serial sessions, `Ctrl+B` sidebar collisions inside xterm, pooled SSH reference leaks on session update/delete and protocol reset when duplicating RDP/VNC connections.

## 0.10.0

- Replaced community `ironrdp-wasm` with Devolutions' official IronRDP `web-client` WASM build, resolving blank screens and tearing against `xrdp` 0.9.x while shrinking lazy-loaded RDP JS from 7.7 MB to ~140 KB.
- Added automatic clipboard paste fallback for non-ASCII RDP text input and exponential-backoff session reconnect.
- Added `desktop_close` and ensured `connection_close` closes desktop tabs and reclaims renderer/GPU memory, bringing total MCP tools to 36.
- Pruned native build intermediates from packaged resources.

## 0.9.1

- Embedded AppStream metadata inside Linux AppImage packages so Linux software catalogs can index the application name, summary, screenshots and MIT license directly.

[Go to Downloads](/en/download)
