---
title: Download TermPilot
description: Download TermPilot v0.11.0 for Windows x64, macOS (Apple Silicon) and Linux x64. MIT licensed.
---

# Download

Current release: **v0.11.0**. All installers are published on [GitHub Releases](https://github.com/xy200303/termpilot/releases/latest); see the [changelog](/en/changelog) for release notes.

Official Linux x64 builds target Ubuntu 22.04 (`glibc >= 2.35`) and run on Ubuntu 22.04 / 24.04 and compatible distributions.

<DownloadTable version="0.11.0" />

## Installation Notes

Release binaries are **not code-signed**, so operating systems treat first launch as an unverified publisher:

- **Windows**: click “More info → Run anyway” in Windows SmartScreen.
- **macOS**: right-click the app in Finder and choose “Open” on first launch. Official builds target Apple Silicon (`arm64`); Intel Macs can [build from source](/en/guide/quickstart#build-from-source).
- **Linux**: run `chmod +x` on the AppImage (which includes embedded AppStream metadata), or install the `.deb` package via `sudo dpkg -i`.

## Local Data & Backups

TermPilot has no cloud account system; every configuration and encrypted credential stays on your machine:

| Content | Windows Path |
| --- | --- |
| Saved connections, folders, open tabs, encrypted secrets & settings | `%APPDATA%\TermPilot\termpilot.db` |
| Loopback `/mcp` & `/api` URLs and local Bearer token | `%APPDATA%\TermPilot\mcp.json` |
| Captured screenshots & WebM recordings | `%APPDATA%\TermPilot\screenshots\` |

macOS stores these files under `~/Library/Application Support/TermPilot/`, and Linux under `~/.config/TermPilot/`.

To back up, copy the entire directory. Because secrets in `termpilot.db` are encrypted with your machine's OS keychain, moving the database to a different computer preserves all hosts, ports, jump configs and groups while requiring passwords to be entered once again. On minimal Linux desktops without a system keyring, copy `local-secrets.key` (`0600`) alongside `termpilot.db`.

## Build from Source

```bash
git clone https://github.com/xy200303/termpilot.git
cd termpilot
npm install && npm run dev
```

Package installers for your current OS with `npm run dist:win`, `npm run dist:mac` or `npm run dist:linux`.
