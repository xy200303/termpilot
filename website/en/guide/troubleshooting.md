---
title: Troubleshooting
description: "Diagnose SSH jump rejections, SFTP subsystem errors, RDP / VNC blank screens, serial port discovery and /mcp or /api connectivity."
---

# Troubleshooting

Common issues organized by symptom, followed by local storage locations.

## Connections & Jump Hosts

**Stuck on “Connecting…” until timeout**

Verify host reachability, port number and credentials on each hop. The default connect timeout is 15 seconds and can be raised under **Edit connection → Advanced**.

**Bastion / jump host rejects SFTP with `Channel open failure: platform authorization denied`**

One-shot jump hosts reject a second independent SSH dial. Open **Edit connection → Advanced** and set **File channel** to **Reuse terminal connection** so SFTP shares the existing terminal SSH session.

**Connecting to a machine behind NAT with no public IP**

Create a **Reverse listener** connection. TermPilot binds `127.0.0.1` only; expose that port through your tunnel tool so the remote shell dials back into a tab.

## Remote Files (SFTP)

**“The file channel is not open”**

The remote `sshd` lacks an active SFTP subsystem. In `Auto` mode, TermPilot can configure `internal-sftp` if the account has `root` or passwordless `sudo`; otherwise enable the SFTP subsystem on the server manually.

**Double-clicking a file does not open the editor**

Files larger than `1.5 MB` or containing binary `NUL` bytes are excluded from the inline editor; right-click to download them instead.

## Graphical Desktops (RDP / VNC)

**Embedded RDP fails or warns about a stale session**

Confirm TCP port `3389` is reachable and credentials are valid. Against older `xrdp` servers with a leftover session, wait a few seconds and click Reconnect, or clean up the stale session over SSH. You can also enable the native FreeRDP (`wfreerdp` / `xfreerdp`) option in the connection form for comparison.

**Cannot type CJK characters directly into VNC**

Click the **Chinese keyboard** icon in the top-right tab toolbar to capture local IME composition and forward Unicode keysyms, or use **Send text** to paste whole blocks via the remote clipboard (`Ctrl+Shift+V` for Linux terminals).

## Serial Ports

**`serial_list` is empty or output is garbled**

On Windows verify the `COM` port in Device Manager; on Linux ensure your user belongs to the `dialout` group (re-login after adding). Garbled characters after connecting indicate a baud rate, data bits or parity mismatch.

## Agent, `/mcp` & `/api`

**MCP client or `termpilot` CLI cannot connect**

1. Open **Settings → MCP server** and verify the server switch is enabled without port conflicts.
2. Run `termpilot status` in a local shell to verify `/api/status`.
3. Ensure your MCP client config matches the port and Bearer token in `%APPDATA%\TermPilot\mcp.json` (re-copy the Agent Guide after rotating tokens or changing ports).
4. Both `/mcp` and `/api` bind `127.0.0.1` by design and reject non-loopback connections.

## Local Data Paths

| Content | Windows Path |
| --- | --- |
| Saved connections, folders, tabs, settings & encrypted secrets | `%APPDATA%\TermPilot\termpilot.db` |
| `/mcp` & `/api` URLs and Bearer token | `%APPDATA%\TermPilot\mcp.json` |
| Screenshots & WebM recordings | `%APPDATA%\TermPilot\screenshots\` |

macOS uses `~/Library/Application Support/TermPilot/`; Linux uses `~/.config/TermPilot/`. Uninstallers preserve user data by default — delete the folder manually for a complete wipe. Still stuck? Open an issue on [GitHub Issues](https://github.com/xy200303/termpilot/issues).
