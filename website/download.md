---
title: 下载
description: TermPilot 三端安装包下载：Windows x64、macOS（Apple Silicon）、Linux x64。MIT 开源，安装包未做代码签名。
---

# 下载

当前版本 **v0.11.0**。所有安装包发布于 [GitHub Releases](https://github.com/xy200303/termpilot/releases/latest)，变更记录见[更新日志](/changelog)。

官方 Linux x64 安装包在 Ubuntu 22.04 上构建，要求 `glibc >= 2.35`，兼容 Ubuntu 22.04 / 24.04 及同代发行版。

<DownloadTable version="0.11.0" />

## 安装说明

开源构建产物**没有商业代码签名**，首次启动时系统会按未知发布者提示：

- **Windows**：在 SmartScreen 提示框点击「更多信息 → 仍要运行」。
- **macOS**：首次打开请在访达中右键应用图标，选择「打开」。官方仅发布 Apple Silicon（arm64）包，Intel Mac 请[从源码构建](/guide/quickstart#从源码运行)。
- **Linux**：AppImage 赋予执行权限（`chmod +x`）后直接运行，内含 AppStream 元数据；Debian / Ubuntu 可执行 `sudo dpkg -i` 安装 `.deb` 包。

## 本机数据与备份

TermPilot 不设云端账号体系，全部配置与加密凭据保存在本机目录：

| 内容 | Windows 路径 |
| --- | --- |
| 连接配置、分组、终端布局、密文凭据与设置 | `%APPDATA%\TermPilot\termpilot.db` |
| `/mcp` 与 `/api` 端点及本机访问令牌 | `%APPDATA%\TermPilot\mcp.json` |
| 窗口截图与录屏输出 | `%APPDATA%\TermPilot\screenshots\` |

macOS 对应目录为 `~/Library/Application Support/TermPilot/`，Linux 对应目录为 `~/.config/TermPilot/`。

备份时直接复制整个目录即可。`termpilot.db` 中的口令由当前机器的系统钥匙串加密，迁移到新电脑后连接参数（主机、端口、跳板、分组）完整保留，仅需重新输入一次口令。无桌面钥匙串的最小化 Linux 环境会在同目录生成 `local-secrets.key`（权限 `0600`），迁移时一并复制该密钥文件即可。

## 从源码运行

```bash
git clone https://github.com/xy200303/termpilot.git
cd termpilot
npm install && npm run dev
```

打包当前系统安装包：`npm run dist:win`、`npm run dist:mac` 或 `npm run dist:linux`。
