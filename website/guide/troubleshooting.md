---
title: 故障排查
description: TermPilot 常见问题定位：SSH 跳板被拒、SFTP 打不开、RDP / VNC 黑屏、串口识别以及 /mcp 与 /api 连通性检查。
---

# 故障排查

按常见现象整理排查步骤，末尾附本机数据存放路径。

## 连接与跳板

**一直停在「连接中」并最终超时**

依次确认目标主机与端口可达、跳板机各跳账号无误。默认连接超时为 15 秒，高延迟链路可在「编辑连接 → 高级」中调大超时秒数。

**跳板机或堡垒机报错 `Channel open failure: platform authorization denied`**

部分单次授权堡垒机拒绝同一凭据发起第二次独立连接。打开「编辑连接 → 高级」，将**文件通道**改为**复用终端连接**，使终端与 SFTP 共享首次登录的 SSH 会话。

**连接无公网地址的内网机器**

新建**反向监听**连接：TermPilot 仅在本机 `127.0.0.1` 监听指定端口，配合内网穿透工具映射端口后由目标机器主动连回 shell。

## 远程文件（SFTP）

**提示「文件通道没有打开」**

目标主机的 `sshd` 未配置可用的 SFTP 子系统。在默认的「自动」模式下，若当前账号具备 root 或免密 `sudo` 权限，TermPilot 会尝试启用内置 `internal-sftp`；无权限修改 `sshd` 配置时请由管理员先行开启 SFTP 子系统。

**双击远程文件未进入内置编辑器**

超过 `1.5 MB` 的大文件或包含二进制字节（`NUL`）的文件不会加载进文本编辑器，请右键下载至本地处理。

## 图形桌面（RDP / VNC）

**内嵌 RDP 连接失败或提示残留会话**

确认远端 `3389` 端口可达且账号口令正确。若远端运行旧版 `xrdp` 存在未释放的残留会话，等待数秒点击重连，或通过 SSH 清理残留会话进程；也可在连接表单中勾选切换至本机安装的 FreeRDP（`wfreerdp` / `xfreerdp`）窗口对照排查。

**VNC 下无法直接用输入法打中文**

VNC 画布本身无原生输入法合成上下文。点击标签栏右侧的**中文键盘**按钮开启透明输入接管，或点击**发送文字**通过远端剪贴板整段粘贴（Linux 终端选择 `Ctrl+Shift+V`）。

## 终端与串口

**`serial_list` 为空或串口连接乱码**

Windows 请在设备管理器确认驱动与 `COM` 端口号，Linux 请确认当前用户已加入 `dialout` 组（重新登录后生效）。连接成功但输出乱码通常是波特率、数据位或校验位与硬件固件配置不一致所致。

## Agent、`/mcp` 与 `/api`

**AI 客户端或 `termpilot` 命令行连接失败**

1. 打开「设置 → MCP 服务」，确认开关已启用且未提示端口冲突。
2. 在本机终端执行 `termpilot status`，检查 `/api/status` 返回状态。
3. 确认 AI 客户端配置文件中的端口与 Bearer 令牌与 `%APPDATA%\TermPilot\mcp.json` 一致（修改端口或重置令牌后需重新复制接入指引）。
4. 服务仅监听 `127.0.0.1`，不支持跨机器远程直连。

## 本机数据路径

| 内容 | Windows 路径 |
| --- | --- |
| 连接、分组、终端布局、设置与加密凭据 | `%APPDATA%\TermPilot\termpilot.db` |
| `/mcp`、`/api` 地址与本机访问令牌 | `%APPDATA%\TermPilot\mcp.json` |
| 截图与录屏文件 | `%APPDATA%\TermPilot\screenshots\` |

macOS 位于 `~/Library/Application Support/TermPilot/`，Linux 位于 `~/.config/TermPilot/`。卸载程序默认保留上述用户目录，如需彻底清理请手动删除。仍未解决的问题欢迎提交至 [GitHub Issues](https://github.com/xy200303/termpilot/issues)。
