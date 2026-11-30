---
title: Interface tour
description: "Walkthrough of TermPilot's 3-column layout: activity rail, context drawers, unified 40px tab bar, terminals, desktops and settings."
---

# Interface tour

TermPilot organizes everything into three columns: a **permanent narrow activity rail**, a **collapsible context drawer** (`Ctrl+B` outside terminal focus) and the **multi-tab workspace**.

## 1. Activity Rail & Context Drawers

The far-left rail switches between three drawers plus Settings at the bottom:

### Connections

- **Header controls**: one-click **privacy address mask** (hiding real IPs and domain prefixes), **New (`+`) menu** (all 5 protocols, custom folder groups, local shell) and drawer collapse button.
- **Search & quick filters**: filter by keyword across names, hosts, groups and remarks, or narrow with the `All / Online / SSH / Desktop / Other` pills.
- **Custom folders & compact pills**: organize hosts into folders; multi-port instances on the same domain automatically display port numbers; open terminal windows collapse into a clean count pill at the end of each row.
- **Context menu**: open, duplicate connection, move to group, edit remark, edit parameters, delete or **Copy as agent prompt**.

### Remote Files (SFTP)

Follows the selected forward SSH connection and expands remote directories on demand:

- Toolbar actions for opening a specific path, refreshing, creating folders and uploading local files.
- Right-click any entry to download, rename or delete.
- Double-click text files to open the built-in Monaco editor, complete with save indicators and a one-click **Terminal** return button.

### Agent Hub

Displays live `127.0.0.1:<port>` listener status, connected MCP client count, a **Copy agent guide** shortcut and a live call log of recent tool executions.

## 2. Unified 40px Title-Tab Bar

The window drag region and tab bar share a single 40px top bar to maximize vertical terminal space:

- SSH, Telnet, serial, local shells and embedded VNC / RDP desktops live in one tab row with distinct protocol icons, wheel horizontal scrolling and middle-click close.
- **+** opens a new local terminal; **▾** opens a quick-launch menu of saved connections.
- Contextual right-hand actions adapt to the active tab: viewport / scrollback capture buttons for terminals, plus a live traffic gauge, CJK IME takeover and clipboard text sender for graphical desktops.

## 3. Terminal & Graphical Desktop Canvas

- **Terminals**: WebGL-accelerated `xterm.js` with independent app and terminal color themes. `Ctrl+C` copies when text is selected and sends `SIGINT` otherwise.
- **Graphical desktops**: embedded `noVNC` and official Devolutions `IronRDP` (WASM) render inside the tab with two-way text clipboard sync, four performance modes and 100px coordinate grids for visual agents.

## 4. Settings Dialog

Click the gear icon at the bottom of the rail to configure five panes:

- **Appearance**: independent App theme (`Light` / `Dark` / `Follow system`), Terminal theme, UI language, scrollback limit and composed screenshot mode.
- **MCP server**: toggle the `127.0.0.1` server, customize port, rotate the Bearer token and toggle confirmation modals for dangerous operations.
- **Agent access**: copy the ready-to-paste English onboarding guide containing `/mcp`, token, client config paths and `SKILL.md` path.
- **Call log**: inspect recent MCP and API tool invocations and error details.
- **About**: check the installed version and manually query GitHub Releases for updates.
