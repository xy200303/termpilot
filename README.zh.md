<div align="center">

<img src="resources/icon.svg" width="72" height="72" alt="TermPilot" />

# TermPilot

**你的终端，助手可以接着用。**

将 SSH、Telnet、串口终端与内嵌 VNC、RDP 远程桌面收进同一个桌面窗口。<br/>
登录凭据加密保存在本机；用户在窗口内完成登录后，AI 助手直接复用同一条活动会话或同一个桌面画面继续操作。

<p>
  <a href="https://github.com/xy200303/termpilot/releases/latest"><img alt="最新版本" src="https://img.shields.io/github/v/release/xy200303/termpilot?style=flat-square&color=1d4ed8&label=release"></a>
  <a href="https://term.xyun.dev/"><img alt="官方网站" src="https://img.shields.io/badge/website-term.xyun.dev-243044?style=flat-square"></a>
  <img alt="支持平台" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-475569?style=flat-square">
  <a href="LICENSE"><img alt="开源协议" src="https://img.shields.io/badge/license-MIT-15803d?style=flat-square"></a>
</p>

<p>
  <a href="README.md">English</a> · <b>简体中文</b> &nbsp;|&nbsp;
  <a href="https://term.xyun.dev/">官网</a> ·
  <a href="https://github.com/xy200303/termpilot/releases/latest">下载安装包</a> ·
  <a href="#会话模型">会话模型</a> ·
  <a href="#交给-agent">交给 Agent</a> ·
  <a href="#agent-工具36-个">36 个工具</a> ·
  <a href="CHANGELOG.md">更新日志</a>
</p>

</div>

<p align="center">
  <img src="website/public/shots/hero.png" width="100%" alt="TermPilot 深色三栏式工作区：连接管理、多标签 SSH 终端与内置 MCP 服务" />
</p>

<table>
  <tr>
    <td width="50%">
      <img src="website/public/shots/sftp.png" width="100%" alt="SFTP 远程文件树与内置深色代码编辑器" />
      <p align="center"><sub><b>远程文件与在线编辑</b> — 复用当前 SSH 会话展开目录，双击文本就地修改并写回</sub></p>
    </td>
    <td width="50%">
      <img src="website/public/shots/agent.png" width="100%" alt="Agent 协同抽屉与实时调用记录" />
      <p align="center"><sub><b>Agent 协同面板</b> — 本机回环 <code>/mcp</code> 与 <code>/api</code> 状态、接入指引与实时调用记录</sub></p>
    </td>
  </tr>
</table>

---

## 概览

TermPilot 在本机桌面窗口内统一管理远程连接与 AI 助手操作，不向外部模型暴露密码或私钥：

- **三栏式工作台**：左侧常驻窄图标栏切换**连接管理**、**远程文件（SFTP）**与 **Agent 协同**三个抽屉面板，支持自定义文件夹分组、主机地址一键脱敏，以及合并系统拖动区的 40px 一体化标签栏。
- **终端与共享 SSH 连接池**：SSH、Telnet、串口、本机终端（`PowerShell` / `bash`）与 `127.0.0.1` 反向监听共用同一标签栏。同一条已登录的 SSH 连接可并发复用交互式 PTY、`term_exec` 命令通道与 SFTP 文件通道，避免跳板机重复鉴权。
- **内嵌远程桌面**：VNC 采用内嵌 **noVNC**；RDP 默认采用 Devolutions 官方 **IronRDP（WASM）** 前端，也可按连接切换为 FreeRDP 原生窗口。内嵌桌面与宿主机双向共享文本剪贴板，并提供自适应对比度的 100px 坐标网格供视觉 Agent 精确定位。
- **本机双接口架构（仅绑定 `127.0.0.1`）**：
  - **`/mcp`** — 标准 Streamable HTTP MCP 接口，提供 **36 个工具**，供 Claude Code、Codex、Cursor、Kimi Code、WorkBuddy 与 CodeBuddy 接入。
  - **`/api`** — 无状态 JSON HTTP 接口（`/api/status`、`/api/tools`、`/api/schema`、`/api/call`），供内置 `termpilot` 命令行与本地脚本或 SDK 调用。

## 会话模型

下表对比三类远程操作方式在实际任务中的中断位置：

| 环节 | 独立图形终端 | Agent 自行建立连接 | TermPilot |
| --- | --- | --- | --- |
| **登录与二次验证** | 用户在软件内输入口令与验证码 | Agent 需要读取明文口令、私钥或依赖 `ssh-agent` | 用户在窗口中完成登录，加密凭据始终留在本机 |
| **中途交互输入** | 菜单、安装向导与 `sudo` 密码只能由人工输入 | 非交互式调用遇到提示符即挂起或中断 | Agent 发送的按键直接进入当前画面，过程实时可见 |
| **上下文延续** | 会话保持在线，但 Agent 无法进入该窗口 | 频繁重新连接导致工作目录、环境变量与前台进程丢失 | 用户与 Agent 操作同一扇终端或桌面，无需重复拨号 |
| **高危操作边界** | 人工确认 | 缺少窗口级拦截 | 删除文件与危险命令会在窗口内暂停，等待用户点击确认 |

## 协议与能力矩阵

每条已保存连接分配固定的 `conn-*` 编号，打开的终端分配 `term-*` 编号，图形桌面分配 `view-*` 编号。

| 协议 | 交互式 PTY | `term_exec` 通道 | SFTP 与在线编辑 | 图形桌面 | 说明 |
| --- | :---: | :---: | :---: | :---: | --- |
| **SSH** | 支持 | 支持（可并发，`stdout`/`stderr` 分流） | 支持（单文件 `<= 512 MB`，双击改写） | — | 支持密码与私钥、`ssh -J` 多跳、`ProxyCommand`、从 `~/.ssh/config` 导入 |
| **Telnet** | 支持 | — | — | — | 仅传输终端字节流；屏幕类工具（`term_pty`、`term_write`、截图）行为一致 |
| **串口** | 支持 | — | — | — | 可配置波特率、数据位、停止位与校验位；可通过 `serial_list` 枚举设备 |
| **VNC** | — | — | — | 内嵌 noVNC | 双向文本剪贴板、中文输入法接管、同主机 SSH 读取 Linux AT-SPI 控件树 |
| **RDP** | — | — | — | 内嵌 IronRDP / FreeRDP | 官方 IronRDP WASM 客户端、非 ASCII 文本自动走剪贴板、断线自动退避重连 |

## 交给 Agent

### 1. 标准 MCP 接入（`/mcp`）

1. 打开 TermPilot，在**设置**中启用 **MCP 服务**，再进入 **Agent 接入**点击**复制接入指引**。
2. 将复制的完整指引发送给 **Claude Code**、**Codex**、**Cursor**、**Kimi Code**、**WorkBuddy** 或 **CodeBuddy**。指引包含本机 `/mcp` 地址、Bearer 令牌、各客户端配置文件路径与 `SKILL.md` 文件位置，由 Agent 自动完成 MCP 注册与 Skill 安装。
3. 接入完成后直接说明目标连接与任务即可。指引包含本机访问令牌，仅可发送给本机可信 Agent，请勿提交到代码仓库、公开群聊或截图中。

### 2. 本机命令行与无状态接口（`/api`）

当运行环境不支持 MCP，或需要通过本地脚本、SDK 调用时，可直接执行随包安装的 `termpilot` 命令。该命令通过独立的本机 `/api` 接口（`GET /api/status`、`GET /api/tools`、`GET /api/schema[/:name]`、`POST /api/call`）与窗口通信：

```bash
termpilot status
termpilot tools
termpilot schema term_exec
termpilot call term_list
termpilot call term_exec --json-file args.json --json
```

窗口未启动时，`termpilot` 会先拉起桌面端并自动读取本机 `userData/mcp.json`，无需在命令行参数中粘贴令牌。传入 `--json` 时返回单行结构化结果（`{"ok":true,"data":...,"text":"..."}`）。

## Agent 工具（36 个）

内置共 **36 个工具，分为七族**。工具调用只接受 `conn-*`、`term-*`、`view-*` 编号，名称与备注仅用于识别。

### 常见场景选型

| 场景 | 推荐工具 |
| --- | --- |
| 编译构建、执行测试、采集日志、供程序解析输出 | `term_exec`（原始字节流不折行，返回协议级 `exitCode`，同名 `session` 承接 `cd` 与 `export`） |
| 交互式菜单、TUI 界面、安装向导或 `sudo` 输入 | `term_pty` + `term_write` + `term_lines` |
| 留存终端画面或截取长滚动历史 | `term_screenshot`（支持 `scope=buffer` 或指定 `startLine` / `endLine`） |
| 上传源码或取回构建产物（`<= 512 MB`） | `sftp_upload` / `sftp_download` |
| 操作 VNC / RDP 远程图形界面 | `desktop_screenshot`（100px 坐标网格 + `shotId`）→ `desktop_actions` / `desktop_a11y` |
| 网络抖动断线后恢复原终端 | `term_list` 查看状态 + `term_reconnect` 原地重连 |
| 录制完整操作演示视频 | `app_record`（`action=start` 开始，`stop` 结束并保存 WebM） |

### 七族工具总览

| 工具族 | 数量 | 包含工具 |
| --- | :---: | --- |
| **连接管理** | 6 | `connection_create`、`connection_list`、`connection_update`、`connection_delete`、`connection_open`、`connection_close` |
| **串口枚举** | 1 | `serial_list` |
| **命令执行** | 2 | `term_exec`、`term_pty` |
| **终端画面与标签** | 8 | `term_list`、`term_write`、`term_lines`、`term_screenshot`、`term_reconnect`、`term_update`、`term_close`、`term_open_local` |
| **文件传输（SFTP）** | 6 | `sftp_list`、`sftp_mkdir`、`sftp_upload`、`sftp_download`、`sftp_rename`、`sftp_remove` |
| **图形桌面** | 11 | `desktop_list`、`desktop_close`、`desktop_screenshot`、`desktop_click`、`desktop_key`、`desktop_type`、`desktop_scroll`、`desktop_wait`、`desktop_actions`、`desktop_a11y`、`desktop_perf` |
| **应用窗口** | 2 | `app_screenshot`、`app_record` |

<details>
<summary><b>展开全部 36 个工具说明</b></summary>

#### 1. 连接管理（6）与串口枚举（1）

| 工具 | 说明 |
| --- | --- |
| `connection_create` | 新建并保存 SSH、Telnet、串口、VNC 或 RDP 连接，原生支持跳板机（`jump`、`jumpConnection`、`reuseTargetSecret`、`extraJumps`），返回 `conn-*` 编号 |
| `connection_list` | 列出已保存连接（不含口令），返回 `protocol`、`capabilities` 与跳板信息 |
| `connection_update` | 修改连接参数、跳板配置或写入连接备注 |
| `connection_delete` | 删除连接，同时关闭关联标签并释放共享 SSH 连接池引用 |
| `connection_open` | 按 `conn-*` 编号打开连接，返回对应的 `term-*` 或 `view-*` 编号 |
| `connection_close` | 关闭指定连接下的全部终端标签、桌面标签与文件通道 |
| `serial_list` | 列出本机可用串口设备的路径、厂商与序列号 |

#### 2. 命令执行（2）与终端画面（8）

| 工具 | 说明 |
| --- | --- |
| `term_exec` | 通过独立 SSH exec 通道并发执行命令，支持 `stdout`/`stderr` 分流、协议级 `exitCode`、同名 `session`、`prelude`，并原生支持后台作业托管（`background`、`promoteOnTimeout`、`jobId` 增量轮询/等待/中止/列表） |
| `term_pty` | 向已打开的共享终端输入命令（可选传 `cols` 锁定宽表格列宽），等待提示符返回后输出新增画面 |
| `term_list` | 列出当前打开的全部终端及其编号、连接状态与备注 |
| `term_write` | 向终端发送方向键、回车、`ctrl-c` 等按键组合或原始文本 |
| `term_lines` | 按行号区间读取终端缓冲（省略行号时读取当前屏幕） |
| `term_screenshot` | 截取当前屏幕、指定行区间或整段滚动历史（`scope=buffer`）；遵循设置里的「合成截图」开关（`compose=true` 离屏合成不受弹窗或后台标签遮挡，支持 `cols` 临时列宽） |
| `term_reconnect` | 断线后原地重连同一扇终端，保留原有编号、备注与历史画面 |
| `term_update` | 更新终端备注和/或锁定逻辑列宽（`cols`，`0` 恢复自适应） |
| `term_close` | 关闭指定终端标签 |
| `term_open_local` | 新建一扇本机系统终端标签 |

#### 3. 文件传输 — SFTP（6）

| 工具 | 说明 |
| --- | --- |
| `sftp_list` | 列出远程目录内容 |
| `sftp_mkdir` | 创建远程目录 |
| `sftp_upload` | 上传单个本机文件、递归目录（`recursive=true`）或 `items` 批量队列至远端（单文件上限 `512 MB`） |
| `sftp_download` | 下载单个远端文件、递归目录（`recursive=true`）或 `items` 批量队列至本机（单文件上限 `512 MB`） |
| `sftp_rename` | 重命名或移动远程文件与目录 |
| `sftp_remove` | 删除远程文件或目录（执行前在窗口内暂停并等待用户确认） |

#### 4. 图形桌面（11）与应用窗口（2）

| 工具 | 说明 |
| --- | --- |
| `desktop_list` | 列出已打开的 VNC / RDP 桌面标签并返回 `view-*` 编号 |
| `desktop_close` | 关闭指定图形桌面标签并释放对应内存 |
| `desktop_screenshot` | 截取 VNC、内嵌 RDP 或 Windows 原生客户端窗口；默认叠加 OKLCH 自适应对比度 100px 坐标网格（`grid=false` 关闭，`region` 截取局部区域），返回 `shotId` |
| `desktop_click` | 按截图图片像素坐标执行左键、右键或双击，传入 `shotId` 时自动按截图分辨率换算坐标 |
| `desktop_key` | 发送方向键、回车、`ctrl-c` 等键盘组合键 |
| `desktop_type` | 逐字输入 Unicode 文本，长段中文可通过 `method=clipboard` 写入远端剪贴板粘贴 |
| `desktop_scroll` | 在指定图片坐标处滚动鼠标滚轮 |
| `desktop_wait` | 等待固定时长或等待桌面画面像素稳定 |
| `desktop_actions` | 按顺序批量执行点击、输入、按键、滚动、等待与截图 |
| `desktop_a11y` | 通过同主机 SSH 读取 Linux AT-SPI 无障碍控件树并按控件路径点击 |
| `desktop_perf` | 读取桌面分辨率、当前性能模式（`auto` / `quality` / `balanced` / `speed`）、累计流量与实时上下行速率 |
| `app_screenshot` | 截取包含侧边栏、标签栏与内容区的完整应用窗口，默认带 100px 坐标网格 |
| `app_record` | 启停应用窗口录屏（`fps` 默认 15，`maxSeconds` 最长 600 秒），自动保存为 WebM 文件 |

</details>

## 界面与日常特性

- **清晰管理大量连接**：支持自定义文件夹归类、去除重复用户名显示、同域名多端口实例自动标出端口号，开启隐私开关后同步隐藏列表、标签栏与状态栏中的真实主机地址。
- **桌面流控与中文输入**：提供自动、画质、平衡、流畅四种性能模式，顶栏仪表实时展示上下行速率与累计流量；内置 VNC 中文输入法接管与剪贴板整段发送面板。
- **远程文件就地编辑**：侧边栏按目录层级展开远程文件，双击文本文件（`<= 1.5 MB`）直接在内置编辑器修改，`Ctrl+S` 写回服务器，并支持一键切回对应终端。
- **独立配色与快捷操作**：应用外观主题与终端配色方案独立设置；终端内选中文本按 `Ctrl+C` 为复制，未选中时发送中断信号；右键连接或终端即可「复制为 Agent 提示词」。

## 下载与系统兼容

最新安装包发布于 [GitHub Releases](https://github.com/xy200303/termpilot/releases/latest) 与[官网下载页](https://term.xyun.dev/download)。安装包没有代码签名，版本变更记录见[更新日志](CHANGELOG.md)。

| 平台 | 安装包文件 |
| --- | --- |
| **Windows x64** | `TermPilot.Setup.<version>.exe` · `TermPilot-<version>-win.zip` |
| **macOS（Apple Silicon）** | `TermPilot-<version>-arm64.dmg` · `TermPilot-<version>-arm64-mac.zip` |
| **Linux x64** | `TermPilot-<version>.AppImage` · `termpilot_<version>_amd64.deb` |

### Linux 兼容性与密钥降级

- 官方 Linux x64 安装包在 Ubuntu 22.04 上构建，要求 `glibc >= 2.35`，兼容 Ubuntu 22.04 / 24.04 及同代发行版。发布流水线会自动扫描 `node-pty`、串口与 SSH 原生模块，拦截更高版本的 GLIBC 符号依赖。
- 当系统缺少桌面钥匙串服务时（例如最小化 XFCE 环境），密码、私钥口令与 MCP 令牌会自动改用本机 `userData/local-secrets.key`（权限 `0600`）执行 **AES-256-GCM** 加密；存在系统钥匙串时仍优先调用系统钥匙串。

## 从源码运行

```bash
npm install
npm run dev
```

执行类型检查与生产构建：

```bash
npm run typecheck
npm run build
```

Windows 下本机数据库位于 `%APPDATA%\TermPilot\termpilot.db`（macOS 位于 `~/Library/Application Support/TermPilot/`，Linux 位于 `~/.config/TermPilot/`）。仅打包当前平台可执行 `npm run dist:win`、`npm run dist:mac` 或 `npm run dist:linux`。提交说明、更新日志与工程规范见 [AGENT.md](AGENT.md)。

## 许可

本软件以 [MIT 协议](LICENSE) 开源。参与贡献前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md)。

- VNC 渲染使用 [noVNC](https://github.com/novnc/noVNC)（MPL 2.0），相关许可证及字体依赖说明随安装包附带于 `resources/licenses/novnc/`。
- 内嵌 RDP 客户端基于 Devolutions 官方 [IronRDP](https://github.com/Devolutions/IronRDP) web-client 构建（MIT / Apache-2.0），许可证随安装包附带于 `resources/licenses/ironrdp-wasm/`。
