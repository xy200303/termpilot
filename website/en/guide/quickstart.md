---
title: Quick start
description: Install TermPilot, create SSH or remote desktop connections, browse SFTP files and connect your AI agent.
---

# Quick start

This guide walks from installing TermPilot to opening your first terminal or remote desktop and handing the live session over to an AI assistant.

## 1. Install

Download the installer for your platform from [Downloads](/en/download). Because release binaries are not code-signed, choose “More info → Run anyway” in Windows SmartScreen, or right-click the app in macOS Finder and select “Open” on first launch.

## 2. Create Your First Connection

Launch TermPilot. The narrow activity rail on the far left starts on **Connections**. Click **+** in the drawer header:

1. **Choose a protocol**: SSH (default), Telnet, Serial, VNC or RDP — or create a custom folder group.
2. **Fill in host details**: enter a name, optional folder group, host and port (`22` for SSH). You can also **paste a full `ssh` command** or pick an entry under **Import from `ssh_config`** to auto-fill host, user, key and jump settings.
3. **Authentication**: choose password or private key. Secrets are encrypted with your OS keychain and stored in local SQLite.
4. **Jump host & Advanced (optional)**: configure `ssh -J` multi-hop jumps, `ProxyCommand`, keepalive intervals and SFTP channel reuse.

Click the eye icon in the drawer header at any time to mask real host addresses across the connection list, tab bar and status bar.

## 3. Open a Terminal

Double-click a saved connection to open a tab in the unified 40px title-tab bar:

- **Smart `Ctrl+C`**: copies text when a selection exists, or sends `SIGINT` when nothing is selected; `Ctrl+V` pastes.
- Scroll the mouse wheel over the tab bar to pan horizontally across many tabs, or middle-click a tab to close it.
- Click **+** at the end of the tab bar to open a local shell (`PowerShell` / `bash`), or click **▾** to quick-open any saved connection.

## 4. Open a VNC or RDP Desktop

Choose **VNC** (port `5900`) or **RDP** (port `3389`) in the connection dialog:

- VNC renders via embedded **noVNC**; RDP renders via Devolutions' official **IronRDP (WASM)** web client by default (or optional native FreeRDP).
- Each desktop connection reuses a single desktop tab and shares a two-way text clipboard with your host OS.
- Use the right side of the tab bar to view live bandwidth metrics, switch performance modes (`Auto`, `Quality`, `Balanced`, `Speed`), enable CJK IME takeover or paste blocks via remote clipboard.

## 5. Browse & Edit Remote Files (SFTP)

Click the **folder icon** on the activity rail to open the **Remote Files** drawer for any connected forward SSH session:

- Upload files (`<= 512 MB`), create folders or refresh directories from the drawer toolbar.
- Double-click any text file (`<= 1.5 MB`) to edit it in the built-in Monaco editor, press `Ctrl+S` to write back to the server and click **Terminal** in the editor bar to jump right back to your shell.

## 6. Hand Over to an AI Agent

Click the **Agent Hub** icon on the activity rail (or open **Settings → MCP server**):

1. Enable the **MCP server** (bound strictly to `127.0.0.1`).
2. Click **Copy agent guide** and send it to Claude Code, Codex, Cursor, Kimi Code, WorkBuddy or CodeBuddy. Your agent automatically registers `/mcp` and installs the bundled `SKILL.md`.
3. Ask the agent to inspect or operate your open host. It continues on the session you already signed into without ever seeing your password.

When MCP is unavailable — or inside local shell scripts — use the bundled `termpilot` CLI over the stateless `/api` interface:

```bash
termpilot status
termpilot tools
termpilot schema term_exec
termpilot call term_list --json
```

## Next Steps

- [Interface tour](/en/guide/interface): explore the 3-column workspace, tab bar and settings
- [Core concepts](/en/guide/concepts): understand `conn-*`, `term-*`, `view-*`, pooled SSH and `/mcp` vs `/api`
- [Troubleshooting](/en/guide/troubleshooting): resolve bastion rejections, SFTP errors, desktop blank screens and serial ports
