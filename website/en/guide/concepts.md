---
title: Core concepts
description: How connections, terminals, desktops, the shared SSH connection pool and the dual /mcp & /api interfaces fit together.
---

# Core concepts

Five building blocks explain how TermPilot operates under the hood: **Connections**, **Terminals**, **Desktops**, the **Shared SSH Pool** and the **Dual Loopback Interfaces**.

## Connections (`conn-*`)

A connection is a saved configuration record in local SQLite (protocol, host, port, username, jump host and encrypted credentials). Every connection receives a permanent `conn-*` ID used by all agent tools.

Capabilities follow the underlying network protocol:

| Protocol | Byte Stream PTY | Graphical Desktop | `term_exec` Channel | SFTP | Concurrent Channels |
| --- | :---: | :---: | :---: | :---: | :---: |
| **SSH** | ✓ | — | ✓ | ✓ | ✓ |
| **Telnet** | ✓ | — | — | — | — |
| **Serial** | ✓ | — | — | — | — |
| **VNC** | — | ✓ | — | — | — |
| **RDP** | — | ✓ | — | — | — |

`connection_list` reports both `protocol` and `capabilities` up front; calling an unsupported channel tool returns a clear capability message rather than a cryptic failure.

## Terminals (`term-*`)

A terminal is an open `xterm.js` viewport backed by an interactive byte stream (SSH shell, Telnet, serial port, reverse shell or local OS shell), addressed by a `term-*` ID.

Across app restarts, open terminal IDs, titles, remarks and rendered scrollback lines are restored automatically. When a network link drops, call `term_reconnect` to restore the existing tab in place rather than opening duplicate tabs.

## Graphical Desktops (`view-*`)

VNC and RDP connections open a single reusable desktop tab addressed by a `view-*` ID.

Visual agent tools share one coordinate space: `desktop_screenshot` overlays an OKLCH / APCA contrast-checked 100px coordinate grid and returns a `shotId`. Passing `shotId` back to `desktop_click` or `desktop_scroll` automatically scales coordinates even if the window resized after the capture.

## Shared SSH Pool & Multiplexed Channels

Once a forward SSH connection authenticates, TermPilot places the underlying SSH client into a reference-counted **shared pool**. Additional terminal tabs, concurrent `term_exec` runs and the SFTP file browser all multiplex over that single authenticated connection:

- **shell**: interactive PTY streams for human typing and TUI rendering.
- **exec**: isolated `term_exec` command channels returning raw split `stdout` / `stderr` and protocol-level `exitCode` values. Passing the same `session` name preserves `cd` and `export` state across calls.
- **SFTP**: remote file browsing, transfers (`<= 512 MB`) and inline editing. On single-authorization jump hosts, set **File channel** to **Reuse terminal connection** under Advanced so SFTP never triggers a second dial.

## Dual Loopback Interfaces (`/mcp` & `/api`)

Both interfaces listen on the same `127.0.0.1` port and validate the same local Bearer token, with clean separation of duties:

- **`/mcp`**: strictly standard Streamable HTTP MCP exposing 36 tools across 7 families for Claude Code, Codex, Cursor and other MCP clients.
- **`/api`**: stateless JSON HTTP endpoints (`GET /api/status`, `GET /api/tools`, `GET /api/schema[/:name]`, `POST /api/call`) returning `{ ok, data, text }` for the bundled `termpilot` Go CLI and local SDKs.

Plaintext passwords exist in main-process memory only while dialing and are never returned by any tool; destructive commands and file deletions pause for explicit approval in the TermPilot window.
