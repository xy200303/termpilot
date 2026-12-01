<div align="center">

<img src="resources/icon.svg" width="72" height="72" alt="TermPilot" />

# TermPilot

**Your terminals and remote desktops, ready for your assistant to keep using.**

Local SSH, Telnet and serial terminals alongside embedded VNC and RDP desktops in one desktop workspace.<br/>
Credentials stay encrypted on your machine — sign in inside the window, and let your AI agent continue on the same live session.

<p>
  <a href="https://github.com/xy200303/termpilot/releases/latest"><img alt="Latest Release" src="https://img.shields.io/github/v/release/xy200303/termpilot?style=flat-square&color=1d4ed8&label=release"></a>
  <a href="https://term.xyun.dev/en/"><img alt="Website" src="https://img.shields.io/badge/website-term.xyun.dev-243044?style=flat-square"></a>
  <img alt="Platforms" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square">
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/badge/license-MIT-15803d?style=flat-square"></a>
</p>

<p>
  <b>English</b> · <a href="README.zh.md">简体中文</a> &nbsp;|&nbsp;
  <a href="https://term.xyun.dev/en/">Website</a> ·
  <a href="https://github.com/xy200303/termpilot/releases/latest">Download</a> ·
  <a href="#session-model">Session Model</a> ·
  <a href="#handing-over-to-an-agent">Agent Handoff</a> ·
  <a href="#agent-tools-36">36 Tools</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

</div>

<p align="center">
  <img src="website/public/shots/hero.png" width="100%" alt="TermPilot dark-mode 3-column workspace with SSH terminal and MCP server" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="website/public/shots/sftp.png" width="100%" alt="SFTP file tree and built-in dark code editor" />
      <p align="center"><sub><b>Remote Files &amp; Inline Editor</b> — Shared SSH SFTP tree with Ctrl+S write-back</sub></p>
    </td>
    <td width="50%">
      <img src="website/public/shots/agent.png" width="100%" alt="Agent Hub with live MCP server status and call log" />
      <p align="center"><sub><b>Agent Collaboration Hub</b> — Loopback <code>/mcp</code> &amp; <code>/api</code> status with live tool audit log</sub></p>
    </td>
  </tr>
</table>

---

## Overview

TermPilot unifies everyday human remote access and AI agent execution in a single Electron desktop app without handing passwords or private keys to external models:

- **Three-Column Workspace**: A permanent narrow activity rail switches between **Connections**, **Remote Files (SFTP)** and **Agent Collaboration**, paired with a collapsible drawer, custom connection folders, host-address privacy masking and a unified 40px title-tab bar.
- **Terminals & Shared SSH Pool**: SSH, Telnet, serial ports, local shells (`PowerShell` / `bash`) and `127.0.0.1` reverse shells share one tab row. A single authenticated SSH session multiplexes interactive PTYs, concurrent `term_exec` channels and SFTP file trees without re-dialing jump hosts.
- **Embedded Remote Desktops**: VNC runs on embedded **noVNC**; RDP runs on Devolutions' official **IronRDP (WASM)** web client by default (with an optional native FreeRDP mode). Both share bidirectional text clipboards with the host and expose adaptive 100px coordinate grids for visual agents.
- **Dual Local Agent Interfaces (`127.0.0.1` only)**:
  - **`/mcp`** — Standard Streamable HTTP MCP endpoint exposing **36 tools** for Claude Code, Codex, Cursor, Kimi Code, WorkBuddy and CodeBuddy.
  - **`/api`** — Stateless JSON HTTP interface (`/api/status`, `/api/tools`, `/api/schema`, `/api/call`) powering the bundled `termpilot` Go CLI and local automation scripts.

## Session Model

The table below compares where real-world operations break across standalone terminals, headless agent SSH and TermPilot:

| Stage | Standalone GUI Terminal | Agent Dials SSH Directly | TermPilot |
| --- | --- | --- | --- |
| **Sign-in & 2FA** | User types passwords and OTPs in the app | Agent needs raw passwords, keys or `ssh-agent` | User signs in inside the window; secrets stay encrypted locally |
| **Mid-task Prompts** | Interactive menus, wizards and `sudo` require manual typing | Non-interactive calls hang or drop when prompts appear | Agent keystrokes land on the live screen while you watch |
| **Continuity** | Session persists, but the agent cannot enter the window | Frequent reconnects lose `cwd`, environment variables and state | Human and agent share the exact same open session |
| **Safety Boundary** | Manual | Unchecked shell execution | Destructive commands and file deletions pause for user approval in the window |

## Protocol & Capability Matrix

Each saved connection receives a stable `conn-*` identifier; open terminals use `term-*` and graphical desktops use `view-*`.

| Protocol | Interactive PTY | `term_exec` Channel | SFTP & Online Editor | Graphical Desktop | Notes |
| --- | :---: | :---: | :---: | :---: | --- |
| **SSH** | Yes | Yes (concurrent, split `stdout`/`stderr`) | Yes (`<= 512 MB`, in-place save) | — | Supports password / key, `ssh -J` multi-hop, `ProxyCommand`, `~/.ssh/config` import |
| **Telnet** | Yes | — | — | — | Raw byte stream; screen tools (`term_pty`, `term_write`, screenshots) work identically |
| **Serial** | Yes | — | — | — | Configurable baud rate, data bits, stop bits and parity; discoverable via `serial_list` |
| **VNC** | — | — | — | Embedded noVNC | Bidirectional clipboard, CJK IME takeover, Linux AT-SPI control tree via SSH |
| **RDP** | — | — | — | Embedded IronRDP / FreeRDP | Official IronRDP WASM client, auto clipboard paste for non-ASCII, session reconnect |

## Handing Over to an Agent

### 1. Standard MCP (`/mcp`)

1. Open TermPilot, enable **MCP server** in **Settings**, then open **Agent access** and click **Copy agent guide**.
2. Paste the copied guide into **Claude Code**, **Codex**, **Cursor**, **Kimi Code**, **WorkBuddy** or **CodeBuddy**. The guide includes the loopback `/mcp` endpoint, Bearer token, client-specific config file paths and bundled `SKILL.md` path so the agent registers the server and installs the skill automatically.
3. State the target connection and task. Never paste the guide into repositories, public chats or screenshots — its Bearer token grants access to your local TermPilot instance.

### 2. Local CLI & Stateless HTTP API (`/api`)

When MCP is unavailable — or when writing local scripts and SDK integrations — use the bundled `termpilot` CLI, which talks to the dedicated `/api` loopback interface (`GET /api/status`, `GET /api/tools`, `GET /api/schema[/:name]`, `POST /api/call`):

```bash
termpilot status
termpilot tools
termpilot schema term_exec
termpilot call term_list
termpilot call term_exec --json-file args.json --json
```

If TermPilot is not running, `termpilot` launches the desktop app automatically and reads `userData/mcp.json` directly without exposing the token on the command line. Passing `--json` outputs structured single-line JSON (`{"ok":true,"data":...,"text":"..."}`).

## Agent Tools (36)

TermPilot exposes **36 tools across 7 families**. Tool calls address resources strictly by ID (`conn-*`, `term-*`, `view-*`); display names and remarks are metadata for recognition.

### Recommended Tool Selection

| Scenario | Recommended Tool |
| --- | --- |
| Build, test, inspect logs or parse command output in code | `term_exec` (clean byte streams, real `exitCode`, named `session` preserves `cd` / `export`) |
| Drive TUIs, interactive installers or `sudo` prompts | `term_pty` + `term_write` + `term_lines` |
| Capture terminal evidence or long scrollback | `term_screenshot` (`scope=buffer` or `startLine` / `endLine`) |
| Upload code or retrieve build artifacts (`<= 512 MB`) | `sftp_upload` / `sftp_download` |
| Operate remote GUI apps over VNC or RDP | `desktop_screenshot` (100px grid + `shotId`) → `desktop_actions` / `desktop_a11y` |
| Recover after a network drop without opening duplicate tabs | `term_list` → `term_reconnect` |
| Record an end-to-end window walkthrough | `app_record` (`action=start` / `stop`, saves WebM) |

### Tool Families Overview

| Family | Count | Tools |
| --- | :---: | --- |
| **Connection Management** | 6 | `connection_create`, `connection_list`, `connection_update`, `connection_delete`, `connection_open`, `connection_close` |
| **Serial Discovery** | 1 | `serial_list` |
| **Command Execution** | 2 | `term_exec`, `term_pty` |
| **Terminal Screen & Tabs** | 8 | `term_list`, `term_write`, `term_lines`, `term_screenshot`, `term_reconnect`, `term_update`, `term_close`, `term_open_local` |
| **File Transfer (SFTP)** | 6 | `sftp_list`, `sftp_mkdir`, `sftp_upload`, `sftp_download`, `sftp_rename`, `sftp_remove` |
| **Graphical Desktop** | 11 | `desktop_list`, `desktop_close`, `desktop_screenshot`, `desktop_click`, `desktop_key`, `desktop_type`, `desktop_scroll`, `desktop_wait`, `desktop_actions`, `desktop_a11y`, `desktop_perf` |
| **Application Window** | 2 | `app_screenshot`, `app_record` |

<details>
<summary><b>Expand Full 36-Tool Reference</b></summary>

#### 1. Connection Management (6) & Serial Discovery (1)

| Tool | Description |
| --- | --- |
| `connection_create` | Save a new SSH, Telnet, serial, VNC or RDP connection with optional ProxyJump (`jump`, `jumpConnection`, `reuseTargetSecret`, `extraJumps`); returns a `conn-*` ID |
| `connection_list` | List saved connections without secrets, including `protocol`, `capabilities` and jump metadata |
| `connection_update` | Update connection parameters, ProxyJump settings or remarks |
| `connection_delete` | Delete a connection, close its tabs and release pooled SSH sessions |
| `connection_open` | Open a saved `conn-*` connection and return its `term-*` or `view-*` ID |
| `connection_close` | Close all terminals, desktop tabs and file channels belonging to a connection |
| `serial_list` | Enumerate local serial ports (device path, manufacturer, serial number) |

#### 2. Command Execution (2) & Terminal Screen (8)

| Tool | Description |
| --- | --- |
| `term_exec` | Run commands on an isolated SSH exec channel with split `stdout`/`stderr`, real `exitCode`, named `session`, `prelude`, plus native background jobs (`background`, `promoteOnTimeout`, `jobId` incremental poll/wait/kill/list) |
| `term_pty` | Send a command into an open shared terminal (optionally locking `cols` for wide tables) and return newly rendered output |
| `term_list` | List open terminals with `term-*` ID, connection, status and remark |
| `term_write` | Send keystrokes (`up`, `down`, `enter`, `ctrl-c`, etc.) or raw text into a PTY |
| `term_lines` | Read terminal buffer lines by range (or current viewport when omitted) |
| `term_screenshot` | Capture the viewport, line range or full scrollback (`scope=buffer`); respects Settings' Compose switch (`compose=true` renders offscreen unaffected by modals/background tabs, `cols` sets temporary width) |
| `term_reconnect` | Reconnect a dropped terminal in place while preserving its ID, remark and scrollback |
| `term_update` | Update a terminal's remark and/or lock logical column width (`cols`, `0` restores auto-fit) |
| `term_close` | Close a terminal tab |
| `term_open_local` | Open a local system shell tab |

#### 3. File Transfer — SFTP (6)

| Tool | Description |
| --- | --- |
| `sftp_list` | List remote directory entries |
| `sftp_mkdir` | Create a remote directory |
| `sftp_upload` | Upload a local file, recursive directory (`recursive=true`) or batch `items` queue (`<= 512 MB` per file) |
| `sftp_download` | Download a remote file, recursive directory (`recursive=true`) or batch `items` queue (`<= 512 MB` per file) |
| `sftp_rename` | Rename or move a remote path |
| `sftp_remove` | Delete a remote file or directory (pauses for user confirmation in window) |

#### 4. Graphical Desktop (11) & App Window (2)

| Tool | Description |
| --- | --- |
| `desktop_list` | List active VNC / RDP desktop tabs and return `view-*` IDs |
| `desktop_close` | Close a specific desktop tab and release its memory |
| `desktop_screenshot` | Capture VNC / embedded RDP / Windows native RDP window with an adaptive OKLCH 100px coordinate grid (`grid=false` to disable, `region` for sub-rects); returns `shotId` |
| `desktop_click` | Click by image pixel coordinates (`left`, `right`, double-click), automatically scaled via `shotId` |
| `desktop_key` | Send key combinations (`enter`, `ctrl-c`, arrows, function keys) |
| `desktop_type` | Type Unicode text character-by-character or paste via remote clipboard (`method=clipboard`) |
| `desktop_scroll` | Scroll at target image coordinates |
| `desktop_wait` | Wait for a fixed duration or until frame pixels settle |
| `desktop_actions` | Execute batched clicks, typing, keys, scrolls, waits and screenshots in one call |
| `desktop_a11y` | Inspect the Linux AT-SPI accessibility tree over same-host SSH and click controls by path |
| `desktop_perf` | Read desktop resolution, active performance mode (`auto` / `quality` / `balanced` / `speed`) and live traffic rates |
| `app_screenshot` | Capture the entire TermPilot window with a 100px coordinate grid (`grid=false` to disable) |
| `app_record` | Start or stop WebM screen recording of the TermPilot window (`fps` default 15, `maxSeconds` up to 600) |

</details>

## Workspace Highlights

- **Smart Connection Organization**: Group connections into custom folders, deduplicate repeated `user@host` labels automatically, highlight multi-port instances on shared GPU gateways and mask host addresses across the UI with one privacy toggle.
- **Desktop Performance Controls**: Switch between `Auto`, `Quality`, `Balanced` and `Speed` modes with a live top-bar traffic gauge, debounced resize, background tab throttling and CJK IME input takeover.
- **In-Place Remote Editing**: Expand remote SFTP directories in the sidebar, double-click text files (`<= 1.5 MB`) to edit in the built-in editor, press `Ctrl+S` to write back and jump straight back to the terminal.
- **Independent Theming**: Configure application appearance (Light / Dark / System) independently from terminal color schemes.

## Download & Platform Compatibility

Download the latest installers from [GitHub Releases](https://github.com/xy200303/termpilot/releases/latest) or the [official download page](https://term.xyun.dev/en/download). Packages are not code-signed; see the [changelog](CHANGELOG.md) for release notes.

| Platform | Packages |
| --- | --- |
| **Windows x64** | `TermPilot.Setup.<version>.exe` · `TermPilot-<version>-win.zip` |
| **macOS (Apple Silicon)** | `TermPilot-<version>-arm64.dmg` · `TermPilot-<version>-arm64-mac.zip` |
| **Linux x64** | `TermPilot-<version>.AppImage` · `termpilot_<version>_amd64.deb` |

### Linux Compatibility & Keyring Fallback

- Official Linux x64 builds target **Ubuntu 22.04 (`glibc >= 2.35`)** and run on Ubuntu 22.04 / 24.04 and compatible distributions. The release pipeline verifies `node-pty`, serial and SSH native modules to block newer GLIBC symbols.
- When no desktop keyring is available (such as minimal XFCE or headless X11 sessions), credentials and the MCP token fall back automatically to local **AES-256-GCM** encryption backed by `userData/local-secrets.key` (`0600`), while still preferring the system keychain whenever present.

## Build from Source

```bash
npm install
npm run dev
```

Type-check and build production bundles:

```bash
npm run typecheck
npm run build
```

Local SQLite storage lives at `%APPDATA%\TermPilot\termpilot.db` on Windows (`~/Library/Application Support/TermPilot/` on macOS, `~/.config/TermPilot/` on Linux). To package for your current OS, run `npm run dist:win`, `npm run dist:mac` or `npm run dist:linux`. Engineering conventions are documented in [AGENT.md](AGENT.md).

## License

Released under the [MIT License](LICENSE). Please read [CONTRIBUTING.md](CONTRIBUTING.md) before submitting pull requests.

- VNC rendering uses [noVNC](https://github.com/novnc/noVNC) (MPL 2.0), with license texts bundled under `resources/licenses/novnc/`.
- Embedded RDP uses Devolutions' official [IronRDP](https://github.com/Devolutions/IronRDP) web client (MIT / Apache-2.0), with license texts bundled under `resources/licenses/ironrdp-wasm/`.
