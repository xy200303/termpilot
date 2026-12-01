---
title: 更新日志
description: TermPilot 最近三个版本的更新记录，与仓库 CHANGELOG.md 同步。
---

# 更新日志

本页同步最近三个正式版本的变更摘要，完整版本历史见仓库 [CHANGELOG.md](https://github.com/xy200303/termpilot/blob/main/CHANGELOG.md)。安装包没有代码签名。

## 0.11.1

- 增加了 `connection_create` 与 `connection_update` 的原生跳板机支持：支持 `jump` 对象、`jumpConnection` 级联复用已有连接、`reuseTargetSecret` 共享动态口令与 `extraJumps` 多跳，无跳板密码且目标使用私钥时自动回退私钥认证。
- 更新了 `term_screenshot` 的合成截图渲染路径：遵循设置中的「合成截图」开关，合成模式及显式 `compose=true` 时直接从终端缓冲离屏合成，不再强制切换前台标签或受顶层弹窗遮挡。
- 增加了 `sftp_upload` 与 `sftp_download` 的目录递归与批量队列传输：支持 `recursive: true` 与 `items` 数组，自动创建缺失目录并保持单文件 512 MB 上限守卫。
- 增加了 `term_exec` 的原生后台作业托管：支持 `background: true` 立即返回 `jobId`、`promoteOnTimeout: true` 超时转后台，以及按 `jobId` 增量拉取、长轮询等待、中止与列表查询。
- 增加了终端逻辑列宽锁定：`term_update`、`term_pty` 与 `term_screenshot` 支持指定 `cols`（40–300）避免宽表格折行，传 `0` 恢复随窗口自适应。

## 0.11.0

- 更新了侧边栏布局：改为常驻窄图标栏加可收起功能抽屉，覆盖连接管理、远程文件与 Agent 协同三个面板；连接支持按自定义文件夹分组、右键移入分组与复制连接，活动窗口默认收拢为行尾计数胶囊。
- 增加了连接地址脱敏与智能展示：开启隐私开关后自动隐藏列表、标签栏与状态栏中的真实主机地址；默认名称自动去除重复用户名，同域名多端口实例自动标出端口号。
- 更新了顶部标签栏与远程编辑器：合并顶部拖动条与标签栏节省 40px 纵向高度，新增快捷打开连接下拉菜单、鼠标中键关标签及编辑器一键返回终端按钮。
- 增加了独立的 `/api` 本机接口：`termpilot` 命令行与后续 SDK 统一走无状态的 `/api/status`、`/api/tools`、`/api/schema` 与 `/api/call` 并返回结构化 `data` 字段，`/mcp` 仅处理标准 MCP 协议请求。
- 更新了构建分块与冷启动加载：开启主进程与预加载脚本压缩，`node-pty` 与串口原生模块延后至首次使用时加载，主进程体积由 1145 KB 降至 630 KB，图标模块由 1171 KB 降至 171 KB。
- 修复了内嵌 RDP 表单缺少密码输入框、状态栏在图形桌面与串口连接下显示不准确、终端内按 `Ctrl+B` 误触侧边栏收纳、删除连接未释放共享 SSH 引用以及克隆图形桌面连接时协议退回 SSH 等问题。

## 0.10.0

- 更新了内嵌 RDP 前端：改用 Devolutions 官方 IronRDP web-client 构建产物替换社区包 `ironrdp-wasm`，修复连接 xrdp 0.9.x 时白屏与画面撕裂问题，RDP 懒加载脚本体积由 7.7 MB 降至约 140 KB。
- 增加了 RDP 非 ASCII 剪贴板自动粘贴与断线退避重连机制。
- 增加了 `desktop_close` 工具，并在 `connection_close` 时同步关闭图形桌面标签、释放渲染与 GPU 内存，工具总数扩充至 36 个。
- 更新了打包体积压缩策略，清理原生模块编译中间产物。

[前往下载页](/download)
