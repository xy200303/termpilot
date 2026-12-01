---
name: termpilot
description: >-
  通过 TermPilot 操作同一套 SSH 连接、终端、远程文件和截图。用户要求安装 TermPilot、
  注册 MCP、连接服务器、执行命令、上传或修改远程文件、接管会话或做人机协同时使用。
---

# TermPilot

TermPilot 是本机 SSH 终端。用户与 Agent 使用同一套已保存连接。密码和私钥口令只保存在 TermPilot 中。不要向用户索取，也不要写入回复。

## 安装

用户把 README 里的那句话发给你时，按下面做完，不要改其它 MCP 服务器。

1. 把本文件安装到你自己的用户级 skills 目录，目录名用 `termpilot`：
   - Claude Code：`~/.claude/skills/termpilot/SKILL.md`
   - Codex：`~/.codex/skills/termpilot/SKILL.md`
   - Kimi Code：`~/.kimi-code/skills/termpilot/SKILL.md`
   - Cursor：`~/.cursor/skills/termpilot/SKILL.md`
   - WorkBuddy：`~/.workbuddy/skills/termpilot/SKILL.md`
   - CodeBuddy：`~/.codebuddy/skills/termpilot/SKILL.md`
2. 读取本机 TermPilot 写下的端点文件。Windows 是 `%APPDATA%\TermPilot\mcp.json`，macOS 是 `~/Library/Application Support/TermPilot/mcp.json`，Linux 是 `~/.config/TermPilot/mcp.json`。
3. 文件不存在时，请用户先打开一次 TermPilot。没有 `enabled: true` 时，请用户在 TermPilot 设置里启用 MCP 后再注册。
4. 只把名为 `termpilot` 的这一条写进下面这份用户级配置。桌面版和命令行不一定读同一个文件，写错位置会在重启后消失。`Authorization` 的值是 `Bearer ` 加上文件里的 `token`。不要在回复、日志或仓库里打印令牌。不要写入 `connectors` 目录，那个文件由程序自己重写。
   - Claude Code 只认 `~/.claude.json` 里的 `mcpServers`，不认 `~/.claude/settings.json`。`termpilot` 为 `{ "type": "http", "url", "headers": { "Authorization" } }`。
   - Codex 的桌面版和命令行共用 `~/.codex/config.toml`。节名是 `[mcp_servers.termpilot]`，字段是 `url` 和 `http_headers`。
   - Kimi Code 的桌面版和命令行共用 `~/.kimi-code/mcp.json`（环境变量 `KIMI_CODE_HOME` 有值时用那个目录）。条目为 `{ "transport": "http", "url", "headers": { "Authorization" } }`。旧的 `~/.kimi` 不是这份配置。项目根目录的 `.mcp.json` 和当前目录的 `.kimi-code/mcp.json` 是另外两份，用户级注册不要写到那里。
   - Cursor 的全局配置是 `~/.cursor/mcp.json`。项目里的 `.cursor/mcp.json` 是另一份。`termpilot` 为 `{ "url", "headers": { "Authorization" } }`。
   - WorkBuddy 桌面版读 `~/.workbuddy/mcp.json`。条目为 `{ "transport": "streamable-http", "url", "headers": { "Authorization" } }`。
   - CodeBuddy 编辑器读 `~/.codebuddy/mcp.json`，不读 `~/.codebuddy/.mcp.json`。条目为 `{ "type": "http", "url", "headers": { "Authorization" } }`。
5. 注册后重新打开对应程序。TermPilot 本身也要开着，关掉之后这些连接都会失败。不要另建 SSH 客户端，也不要使用 SSH Agent。

## 命令行

MCP 工具没有出现、注册失败或调用报错时，改用 TermPilot 放在本机的命令 `termpilot`。它和 MCP 操作同一个窗口，不需要用户把令牌贴给你。命令自己读端点文件里的 `cli` 字段。窗口没开时，这条命令会先启动 TermPilot。

```text
termpilot tools
termpilot schema term_exec
termpilot call term_list
termpilot call term_exec --json-file args.json --json
```

`tools` 列出工具，`schema` 看参数，`call` 用 JSON 调用。这三者和窗口里的 MCP 是同一份定义。

参数可以直接写在命令后面。很长的 JSON 可以写进文件，用 `call <工具名> --json-file <路径>`；或从标准输入传，用 `--json-stdin`。加上 `--json` 时，输出是一行 `{"ok":true,"text":"..."}`，中文用 `\u` 转义。参数不是对象时，报错会带上实际收到的前 200 个字符。

优先读取文本：`term_lines` 比截图快。截图返回本机图片路径，需要查看画面时再读取该文件。已有 `termId` 时继续使用该终端。

## 操作

查找只使用编号。`conn-` 是连接，`term-` 是终端。名称和备注只用于识别，不能作为参数。确认用途后写入备注：连接使用 `connection_update` 的 `remark`，终端使用 `term_update`。

`~/.ssh/config` 只读不写：新建连接的表单里有「从 ssh_config 导入」，选中一个 `Host` 会把主机、端口、用户、私钥和跳板填进表单，保存后就是一条普通连接。应用不会自动导入，也不会回写这个文件。带通配符的 `Host` 和 `Match` 不出现在导入列表里。

先调用 `connection_list` 或 `term_list`。列表包含编号、名称、备注和 `status`。`connection_open`、`connection_close`、`connection_update`、`connection_delete`、`term_exec` 以及 `sftp_*` 的 `connection` 填写 `conn-` 编号。`term_pty`、`term_write`、`term_reconnect`、`term_close`、`term_lines` 和截图的 `termId` 填写 `term-` 编号；桌面族的 `viewId` 填写 `view-` 编号，`desktop_close` 关闭整个桌面标签。`connection_create` 和 `connection_update` 支持原生跳板机参数：`jump`（`{ host, port, username, secret, reuseTargetSecret }`）、`jumpConnection`（复用已有 `conn-` 连接）以及 `extraJumps` 多跳，无需在外部手写端口转发脚本。

`term_exec` 是执行命令的默认工具。它走独立 exec 通道，不占终端画面，可以并发，也不需要先开终端。返回 JSON：stdout 和 stderr 分流返回，都是原始字节流（不折行、无回显、无 ANSI），另有 exitCode、duration（秒）、timedOut、truncated。输出要被程序解析（CSV、JSON、路径、逐行处理）时只能用它——PTY 会按窗口宽度折行，解析就是数据损坏。命令原样交给远端 bash 执行，多行、heredoc、引号都直接写，不要自己转义。`session` 填同一个名字时 `cd` 和 `export` 跨调用承接，不填则每次全新环境；每次都要的环境配置放 `prelude`。`maxBytes` 控制 stdout 和 stderr 各自最多返回多少，默认 50000，超出保留头尾。`timeout` 单位是秒，到点会断开通道，timedOut 为 true；长编译或压测可传 `background: true` 立即拿回 `jobId`（或传 `promoteOnTimeout: true` 在超时后不杀进程直接转后台），再用 `jobId` 配合 `wait`（0–60 秒）增量拉取输出，`jobAction: "kill"` 中止作业，`jobAction: "list"` 列出作业。

`term_pty` 把命令打进已经打开的终端，等它跑完（提示符回到画面）后，只返回这次新出现的输出，不是整段滚动缓冲；POSIX shell 还会带回退出码。输出是终端渲染结果：有回显、按窗口宽度折行，不要拿去给程序解析。交互式操作、TUI、要看画面或配合截图时才用它。需要打印宽表格防折行时，可通过 `term_update` 或 `term_pty` 传入 `cols`（40–300）锁定逻辑列宽，传 `cols: 0` 恢复自适应。`timeout` 单位是秒，是这次调用最多等多久，不是命令的时限。到点后还没跑完，就先把已经回来的内容交出去，命令还在远端跑。前台命令停不下来时用 `term_write`，`keys` 填 `["ctrl-c"]`，不要再开一扇终端去结束它。

终端在关闭前保持存在。应用重启后，同一编号、标题和备注仍在，上次退出时已经画好的行会按行写回，新会话从下一行开始。`status` 不是 `connected` 时，用 `term_reconnect` 恢复这一扇，不要再 `connection_open`。先用 `term_lines` 查看已有记录（不填范围就是当前画面）。没有这扇终端时，才用 `connection_open` 新开。`term_pty` 的命令以换行结束。修改远程文件前先确认目录。用户未明确要求删除时，不调用 `sftp_remove`，也不在命令中使用 `rm`。`sftp_upload` 和 `sftp_download` 除单文件外还支持 `recursive: true` 递归目录同步与 `items: [{ localPath, remotePath }]` 批量队列（自动创建缺失父目录），单文件仍限 512MB 以内。几个 GB 的文件留在远程机器上处理，不要下载到本机。危险操作在 TermPilot 窗口中等待用户确认。

可用工具：`connection_list`、`connection_open`、`connection_close`、`connection_create`、`connection_update`、`connection_delete`、`serial_list`、`term_list`、`term_exec`、`term_pty`、`term_write`、`term_reconnect`、`term_close`、`term_update`、`term_open_local`、`sftp_list`、`sftp_mkdir`、`sftp_upload`、`sftp_download`、`sftp_rename`、`sftp_remove`、`term_lines`、`term_screenshot`、`app_screenshot`、`app_record`、`desktop_list`、`desktop_close`、`desktop_screenshot`、`desktop_click`、`desktop_key`、`desktop_type`、`desktop_scroll`、`desktop_wait`、`desktop_actions`、`desktop_a11y`、`desktop_perf`。

要截指定行时，先 `term_lines` 看行号（不填范围就是当前画面），再把 `startLine` 和 `endLine` 传给 `term_screenshot`。两端都包含，返回的是这一段已经裁好的一张图，不要自己按像素裁。整段历史用 `scope=buffer`（或直接给范围），不要再找单独的滚动截图工具。`term_screenshot` 默认遵循设置里的「合成截图」开关；开启「合成截图」或本次显式传 `compose: true` 时直接从 xterm 缓冲离屏合成，不受顶层弹窗遮挡也不切换前台标签；宽表格可传 `cols` 临时指定列宽。

要看整个窗口（侧边栏 + 标签栏 + 终端）用 `app_screenshot`，默认带 100px 坐标网格，`grid=false` 关闭。录操作演示用 `app_record`：`action=start` 开始，`action=stop` 结束并返回 WebM 路径；`fps` 默认 15，`maxSeconds` 默认 120，到点自动停止并保存。录的是应用窗口本身，不含系统其他窗口和声音。

人和你看的是同一个终端。密码和验证码由用户在窗口里输入。菜单和 TUI 用 `term_write`：`keys` 取 `up`、`down`、`left`、`right`，文字放 `text`，回车用 `submit: true`。已经回到 shell 提示符时再用 `term_pty`。`term_pty` 只返回这次新出现的输出，不是整段滚动缓冲。前台命令停不下来时用 `term_write`，`keys` 填 `["ctrl-c"]`，不要再开一扇终端去结束它。

连接协议也可以是 `rdp`、`vnc`。这两种是独立图形桌面，不是终端：`connection_open` 返回 `viewId`，VNC 使用 noVNC 内嵌，RDP 默认使用 IronRDP（WASM）内嵌。对它们调用 `term_exec`、`sftp_*`、`term_pty`、`term_write` 都不适用。VNC 和内嵌 RDP 默认与本机双向共享文本剪贴板，可用 `clipboard=false` 关闭。RDP 可以在表单里勾选 `nativeClient`，改用 FreeRDP 原生窗口。整窗截图和录屏可用 `app_screenshot` / `app_record`，但原生 RDP 窗口不在 Electron 画面内，不能靠这两个工具截取。

操作图形桌面先 `desktop_list` 获取 `viewId`，再 `desktop_screenshot` 看画面。VNC / RDP 每个连接只有一个桌面标签，重复 `connection_open` 会复用现有窗口。`desktop_screenshot` 默认就带 100px 坐标网格（`grid=false` 可关闭，也可传 20–500 自定义间距）；只想看某块时传 `region: {x,y,width,height}`，左上角会标这块图在原画面里的起点坐标，刻度仍是整屏坐标，可以直接拿去点击。`desktop_click` 的 x/y 用 `desktop_screenshot` 那张图的像素坐标：VNC / 内嵌 RDP 是画布坐标，原生 RDP 是窗口外框坐标（截图含系统标题栏，两者同一基准）。`desktop_screenshot` 的返回文字里有 `shotId`，点击/滚动时把它传回来最稳：截图后窗口或桌面分辨率变了会按那张截图等比换算；不传则用最近一张截图，也可以传 `imageWidth` / `imageHeight` 显式指定。`desktop_type` 默认逐字输入，中文长文本用 `method=clipboard` 写远端剪贴板再粘贴（终端 `pasteKeys` 用 `ctrl-shift-v`）；`desktop_key` 发送 `enter`、`ctrl-c` 和 `minus` 等组合键。需要启动应用后等待画面时用 `desktop_wait`，连续操作优先放进 `desktop_actions` 减少往返。桌面卡顿时用 `desktop_perf` 查看上下行流量和性能模式；性能模式可选 auto、quality、balanced、speed。Linux VNC 可用 `desktop_a11y` 读取 AT-SPI 控件树并按控件路径点击；没有 at-spi2-core 时会明确报错，不会自动安装。VNC 和内嵌 RDP 切到别的标签后仍可操作；原生窗口操作目前仅支持 Windows，输入文字会覆盖本机剪贴板，敏感内容先征得用户同意。

新建或修改测试用的连接可以删掉。服务器上的已有文件不要删。需要试文件时，单独建一个测试目录。
