---
title: Changelog
description: Recent TermPilot release notes synchronized with CHANGELOG.md.
---

# Changelog

This page summarizes the three most recent releases. Full release history is available in [CHANGELOG.md](https://github.com/xy200303/termpilot/blob/main/CHANGELOG.md). Release binaries are not code-signed.

## 0.11.1

- Added native ProxyJump support to `connection_create` and `connection_update`: supports a `jump` object, `jumpConnection` cascading over an existing saved connection, `reuseTargetSecret` for shared dynamic credentials and `extraJumps` multi-hop chains, falling back to private-key auth when a jump hop has no password and the target uses key auth.
- Updated compose-mode rendering for `term_screenshot`: respects the "Compose screenshots" toggle in Settings and renders offscreen directly from the terminal buffer whenever compose mode is enabled or `compose=true` is passed, without forcing a tab switch or being occluded by open modals.
- Added recursive directory and batch queue transfers to `sftp_upload` and `sftp_download`: supports `recursive: true` and an `items` transfer array, auto-creating missing directories while enforcing the 512 MB per-file limit.
- Added native background job hosting to `term_exec`: supports `background: true` to return a `jobId` immediately, `promoteOnTimeout: true` to promote long commands to the background on timeout, plus incremental polling, wait-polling, termination and job listing by `jobId`.
- Added logical terminal column-width locking: `term_update`, `term_pty` and `term_screenshot` accept `cols` (40–300) to avoid line wrapping on wide tables, with `0` restoring automatic fit to the window.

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

[Go to Downloads](/en/download)
