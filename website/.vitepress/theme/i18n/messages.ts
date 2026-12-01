/* Bilingual website copy table.
   Keys in zh-CN and en must stay strictly identical. */
export const messages = {
  'zh-CN': {
    home: {
      announcement: '原生跳板机参数、递归批量 SFTP、后台 exec 作业托管与逻辑列宽锁定上线',
      hero: {
        lines: ['你的终端，', '助手可以接着用。'],
        sub: '将 SSH、Telnet、串口终端与内嵌 VNC、RDP 远程桌面收进同一个桌面窗口。用户在窗口内完成登录后，AI 助手通过本机 /mcp 与 /api 接口直接复用同一条会话或桌面画面——登录凭据始终留在本机。',
        alt: 'TermPilot 深色三栏式工作台实拍截图'
      },
      cta: {
        download: '下载安装包',
        docs: '使用文档',
        github: 'GitHub 仓库 ↗'
      },
      plat: 'Windows x64 · macOS (Apple Silicon) · Linux x64 · MIT 开源协议',
      stage: {
        ariaLabel: '切换实拍工作台画面',
        tabs: [
          {
            id: 'hero',
            label: '三栏终端工作台',
            badge: 'SSH + 连接池',
            src: '/shots/hero.png',
            caption: '常驻窄图标栏 + 自定义分组抽屉 + 40px 一体化多标签终端与实时状态栏'
          },
          {
            id: 'sftp',
            label: 'SFTP 与在线编辑',
            badge: 'Monaco',
            src: '/shots/sftp.png',
            caption: '复用当前已登录 SSH 会话展开远程目录，双击文本文件就地高亮编辑并一键返回终端'
          },
          {
            id: 'agent',
            label: 'Agent 协同与审计',
            badge: '/mcp · /api',
            src: '/shots/agent.png',
            caption: '仅监听 127.0.0.1 回环，一键复制接入指引并实时追踪每一次工具调用记录'
          },
          {
            id: 'connection',
            label: '五合一连接配置',
            badge: '5 类协议',
            src: '/shots/connection.png',
            caption: 'SSH、Telnet、串口、VNC、RDP 共用统一表单，支持粘贴整行命令与从 ssh_config 导入'
          }
        ]
      },
      stats: [
        {
          value: '5',
          label: '类远程协议',
          note: 'SSH · Telnet · 串口 · VNC · RDP'
        },
        {
          value: '36',
          label: '个标准工具',
          note: '覆盖连接、终端、Exec、SFTP、桌面与录屏'
        },
        {
          value: '127.0.0.1',
          label: '回环双接口',
          note: '标准 /mcp 协议与无状态 /api 分离'
        },
        {
          value: '0',
          label: '遥测与云同步',
          note: 'safeStorage 本机加密，无统计上报'
        }
      ],
      headings: {
        tracks: '一套深色桌面底座，打通连接、桌面、执行与传输',
        arch: '双通道本机接口：标准 /mcp 与无状态 /api',
        shots: '真实运行画面',
        steps: '从建立连接到交给助手接力',
        privacy: '本地优先的安全边界',
        compare: '关键中断点对比',
        specs: '技术规格与从源码构建',
        changelog: '最近版本更新',
        faqs: '常见问题',
        final: '下载 TermPilot，让你的终端随时可由助手接力'
      },
      arch: {
        sub: '所有控制请求严格限制在 127.0.0.1 回环网卡内流转，共享同一个已登录的 SSH 连接池与内嵌桌面实例。',
        mcpTitle: '标准 MCP 客户端（/mcp）',
        mcpClients: 'Claude Code · Codex · Cursor · Kimi Code · WorkBuddy · CodeBuddy',
        mcpDesc: '基于 Streamable HTTP 标准协议暴露七族 36 个工具。在设置页点击「复制接入指引」即可由 Agent 自动完成配置与 Skill 安装。',
        coreTitle: 'TermPilot 主进程底座',
        coreItems: [
          'SSH 共享连接池（PTY / Exec / SFTP 多路复用）',
          '内嵌官方 IronRDP（WASM）与 noVNC 画布',
          '高危命令与删除操作窗口级拦截确认',
          'safeStorage 钥匙串与 AES-256-GCM 本机密文'
        ],
        apiTitle: '命令行与 SDK 接口（/api）',
        apiClients: 'termpilot status · tools · schema · call --json',
        apiDesc: '独立的无状态 JSON 接口，返回结构化 ok / data / text 字段。桌面未打开时命令行会自动拉起窗口并读取本机令牌。'
      },
      tracks: [
        {
          key: 'connect',
          badge: 'SSH · Telnet · Serial · Reverse',
          title: '三栏连接管理',
          summary: '常驻窄图标栏搭配可收起抽屉，几百台主机也能按自定义文件夹清晰归类。',
          points: [
            'SSH 支持密码、私钥、ssh -J 多跳跳板与 ProxyCommand，支持从 ~/.ssh/config 导入',
            '开启隐私脱敏开关后，列表、标签栏与状态栏同步隐藏真实主机地址',
            '自动去除重复用户名显示，同域名多端口实例自动标出端口号',
            '无公网地址设备可连回本机 127.0.0.1 反向监听端口'
          ]
        },
        {
          key: 'desktop',
          badge: 'IronRDP WASM · noVNC · AT-SPI',
          title: '内嵌远程图形桌面',
          summary: 'VNC 与 RDP 直接渲染在应用标签内，无需外挂外部窗口，剪贴板与视觉坐标开箱可用。',
          points: [
            'RDP 默认采用 Devolutions 官方 IronRDP WASM 客户端，兼容 xrdp 0.9/0.10，也可切 FreeRDP',
            '截图默认叠加 OKLCH 自适应对比度 100px 坐标网格，凭 shotId 自动换算缩放坐标',
            '宿主机与远端双向同步文本剪贴板，支持中文输入法接管与非 ASCII 自动粘贴',
            '提供自动、画质、平衡、流畅四档模式与顶栏实时流量仪表'
          ]
        },
        {
          key: 'operate',
          badge: 'term_exec · term_pty · Safety Gate',
          title: '人机同窗无缝接力',
          summary: '用户在窗口里输完口令与二次验证，Agent 直接在同一条会话上继续执行。',
          points: [
            'term_exec 走独立通道并发运行：stdout / stderr 原始字节分流，返回协议级退出码',
            '同名 session 跨调用保留 cd 目录与 export 环境变量，无需反复初始化',
            'term_pty 与 term_write 驱动交互式菜单、TUI 与安装向导，过程实时可见',
            '删除文件与危险命令在窗口中暂停，等待用户本人确认后才放行'
          ]
        },
        {
          key: 'transfer',
          badge: 'SFTP · Monaco Editor · 512 MB',
          title: 'SFTP 与就地文本编辑',
          summary: '文件抽屉与终端复用同一条已认证的 SSH 会话，一次性授权跳板机也不会二次拨号。',
          points: [
            '支持上传、下载、新建目录、改名与删除，单文件上限 512 MB',
            '双击 1.5 MB 以内文本文件直接在线编辑，Ctrl+S 写回服务器并可一键返回终端',
            '支持按连接将文件通道设为「复用终端连接」，适配单次授权堡垒机',
            '远端缺少 SFTP 子系统时可自动切换为 internal-sftp'
          ]
        }
      ],
      shots: [
        {
          src: '/shots/hero.png',
          title: '三栏主窗口与多标签终端',
          text: '自定义文件夹归类、隐私地址开关与 40px 一体化标签栏。'
        },
        {
          src: '/shots/sftp.png',
          title: 'SFTP 目录树与内置编辑器',
          text: '远程目录按层展开，双击配置文件在线高亮编辑并直接保存回服务器。'
        },
        {
          src: '/shots/agent.png',
          title: 'Agent 协同与实时调用流',
          text: '查看本机 127.0.0.1 监听状态、复制接入指引并核查每一次工具调用。'
        },
        {
          src: '/shots/import.png',
          title: '从 ssh_config 导入连接',
          text: '选中已有 Host 条目即可自动填入主机、用户、端口与多跳跳板配置。'
        }
      ],
      steps: [
        {
          code: 'conn-*',
          title: '保存或导入连接',
          text: '填写连接表单、粘贴整行 ssh 命令，或从 ~/.ssh/config 一键导入。口令经系统钥匙串加密落盘。'
        },
        {
          code: 'term-* / view-*',
          title: '在窗口内登录',
          text: '双击打开终端或内嵌 RDP / VNC 桌面。多跳跳板自动串联，二次验证由用户本人完成。'
        },
        {
          code: 'Copy Guide',
          title: '复制接入指引',
          text: '在设置或侧边栏复制指引发送给助手，自动完成 /mcp 注册与 Skill 安装。'
        },
        {
          code: 'term_exec',
          title: '后台并发与前台交互',
          text: '自动化脚本走 term_exec 获取干净输出，交互界面走 term_pty 与 desktop_actions。'
        },
        {
          code: 'Ctrl+S',
          title: '传文件与改配置',
          text: '在文件抽屉上传构建产物，或双击远程配置文件在线修改并直接写回服务器。'
        },
        {
          code: 'term_reconnect',
          title: '断线原地恢复',
          text: '应用重启保留标签、备注与历史画面；网络抖动后用 term_reconnect 原地重连同一终端。'
        }
      ],
      privacy: [
        {
          title: '口令仅存本机密文',
          text: '密码与私钥口令经 Electron safeStorage 调用系统钥匙串加密后存入本机 SQLite；无桌面钥匙串的 Linux 环境自动降级为 0600 权限的 AES-256-GCM 本机密钥。任何工具接口均不返回口令。'
        },
        {
          title: '仅绑定 127.0.0.1 回环',
          text: '内置 /mcp 与 /api 服务严格绑定 127.0.0.1，局域网与公网无法访问；每次请求均校验本机 mcp.json 中的随机 Bearer 令牌。'
        },
        {
          title: '零遥测与可审计源码',
          text: '不包含统计埋点、账号体系或崩溃自动上报。全量唯一的主动外联请求仅在用户点击「检查更新」时读取 GitHub Releases。'
        }
      ],
      compare: {
        cols: ['命令行手工 ssh', '传统图形终端', 'Agent 自行连 SSH', 'TermPilot'],
        rows: [
          [
            '登录与二次验证',
            '每次输入口令或配置 ssh-agent',
            '软件保存会话，人工登录',
            '需向 Agent 暴露密钥或明文口令',
            '用户在窗口登录，口令留在本机'
          ],
          [
            '中途交互提示',
            '全程人工按键',
            '全程人工按键',
            '非交互调用遇到菜单即卡死',
            '人工与助手同屏按键，实时可见'
          ],
          [
            '上下文延续',
            '保持在同一终端',
            '助手无法进入已开窗口',
            '频繁重连，目录与变量易丢失',
            '复用同一条连接池与桌面实例'
          ],
          [
            '图形桌面控制',
            '不支持',
            '需另开独立客户端',
            '需额外搭建截图与点击桥接',
            '内嵌 IronRDP / noVNC + 100px 坐标网格'
          ],
          [
            '高危操作确认',
            '人工自行判断',
            '人工自行判断',
            '缺少独立窗口确认机制',
            '窗口内弹窗暂停，人工批准后执行'
          ]
        ]
      },
      specs: [
        ['支持协议', 'SSH（正向 + 127.0.0.1 反向监听）/ Telnet / 串口 / VNC / RDP'],
        ['终端引擎', 'xterm.js + WebGL 渲染；40px 一体化标签栏；选中复制 / 无选中中断合一'],
        ['远程桌面', '内嵌 noVNC 与官方 IronRDP（WASM），可选 FreeRDP 原生窗口；双向剪贴板'],
        ['视觉与无障碍', 'OKLCH / APCA 自适应 100px 坐标网格、shotId 分辨率换算、Linux AT-SPI 控件树'],
        ['SSH 多路复用', '单次登录共享交互式 PTY、并发 exec 通道（stdout/stderr 分流）与 SFTP'],
        ['凭据安全', 'safeStorage 系统钥匙串加密 + Linux AES-256-GCM（0600）自动降级'],
        ['Agent 接口', '标准 /mcp（36 个工具）+ 无状态 /api（Go CLI termpilot 与 SDK 调用）'],
        ['运行平台', 'Windows x64 · macOS（Apple Silicon）· Linux x64（Ubuntu 22.04+，glibc >= 2.35）'],
        ['开源协议', 'MIT（随包附带 noVNC MPL-2.0 与 IronRDP MIT / Apache-2.0 许可文本）']
      ],
      changelog: [
        {
          version: '0.11.1',
          items: [
            'connection_create 与 connection_update 原生支持跳板机（jump、jumpConnection、reuseTargetSecret 与多跳），无跳板密码时自动回退私钥',
            'sftp_upload 与 sftp_download 支持目录递归与批量队列传输；term_exec 新增原生后台作业托管、超时转后台与增量拉取',
            '合成模式 term_screenshot 支持离屏渲染免受弹窗遮挡；term_update、term_pty 与 term_screenshot 支持 cols 逻辑列宽锁定'
          ]
        },
        {
          version: '0.11.0',
          items: [
            '侧边栏升级为三栏式布局（连接管理 / 远程文件 / Agent 协同），支持自定义文件夹分组与主机地址一键隐私脱敏',
            '合并顶部拖动条与标签栏节省 40px 纵向空间，远程编辑器新增一键返回终端按钮',
            '新增独立无状态的 /api 本机接口供 termpilot CLI 与 SDK 调用，/mcp 专注标准协议；主进程体积缩减 45%'
          ]
        },
        {
          version: '0.10.0',
          items: [
            '内嵌 RDP 切换为 Devolutions 官方 IronRDP web-client 构建产物，解决 xrdp 0.9.x 白屏与画面撕裂',
            'RDP 下非 ASCII 文本自动改走远端剪贴板粘贴，支持断线自动退避重连',
            '新增 desktop_close 工具并在关闭桌面标签时彻底释放内存，工具总数扩充至 36 个'
          ]
        }
      ],
      faqs: [
        {
          q: '密码和私钥口令保存在哪里？AI 助手能读到吗？',
          a: '口令经 Electron safeStorage 调用系统钥匙串加密后写入本机 SQLite（Windows 位于 %APPDATA%\\TermPilot\\termpilot.db），仅在拨号瞬间于主进程内存解密。/mcp 与 /api 的任何工具均不返回口令，助手复用的是已建立的会话。'
        },
        {
          q: '/mcp 接口和 /api 接口有什么区别？',
          a: '/mcp 是标准 Streamable HTTP MCP 服务端，供 Claude Code、Codex、Cursor 等客户端长连接挂载；/api 是无状态 JSON HTTP 接口（/api/status、/api/tools、/api/schema、/api/call），供本机 termpilot 命令行与脚本直接调用。两者共享同一套 36 个工具与 Bearer 令牌鉴权。'
        },
        {
          q: '支持一次性授权的跳板机或堡垒机吗？',
          a: '支持。除 ssh -J 多跳与 ProxyCommand 外，可在连接「高级」页将文件通道设为「复用终端连接」，使终端、term_exec 与 SFTP 全部走同一条已登录的 SSH 会话，不触发第二次拨号。'
        },
        {
          q: 'VNC 和内嵌 RDP 如何让 Agent 点准按钮、输入中文？',
          a: 'desktop_screenshot 默认叠加自适应对比度的 100px 像素网格并返回 shotId；调用 desktop_click 时传回 shotId，即使窗口后续缩放也会自动换算坐标。输入中文可使用 desktop_type 的 clipboard 模式直接写入远端剪贴板粘贴。'
        },
        {
          q: 'Linux 安装包对系统版本和桌面钥匙串有什么要求？',
          a: '官方 Linux x64 包基于 Ubuntu 22.04 构建，要求 glibc >= 2.35（Ubuntu 22.04 / 24.04 直接可用）。若使用最小化桌面缺少系统钥匙串，凭据会自动降级为本机 0600 权限的 local-secrets.key（AES-256-GCM）加密。'
        },
        {
          q: '安装时系统提示未知发布者或未签名怎么办？',
          a: '开源构建产物未做商业代码签名。Windows 在 SmartScreen 点击「更多信息 → 仍要运行」，macOS 在访达右键应用选择「打开」。也可克隆仓库执行三条命令自行构建。'
        }
      ],
      oss: {
        title: '从源码构建',
        copy: '复制命令',
        copied: '已复制',
        lead: '源码托管于 ',
        tail: '。推送至 main 自动执行类型检查与构建，创建版本标签自动打包三端安装包并发布 GitHub Release。'
      },
      links: {
        changelogMore: '查看更新日志',
        changelogRepo: 'GitHub CHANGELOG.md ↗'
      },
      final: {
        win: '下载 Windows 版',
        mac: '下载 macOS 版',
        linux: '下载 Linux 版',
        all: '全部安装包与备份说明',
        fine: 'MIT 开源协议 · 安装包未做代码签名 · Copyright © 2026 xy200303'
      }
    },
    download: {
      table: {
        platform: '平台',
        installer: '安装包',
        portable: '免安装 / 其它格式',
        altFormat: '备选包',
        windows: 'Windows x64',
        mac: 'macOS（Apple Silicon）',
        linux: 'Linux x64'
      }
    }
  },
  en: {
    home: {
      announcement: 'Native ProxyJump API, recursive batch SFTP, background term_exec jobs & cols locking',
      hero: {
        lines: ['Terminals and desktops,', 'ready for your agent.'],
        sub: 'TermPilot brings SSH, Telnet and serial terminals together with embedded VNC and RDP desktops in one window. Sign in yourself, then let your AI agent continue on the exact same session via local /mcp and /api — while secrets never leave your machine.',
        alt: 'Real screenshot of TermPilot dark 3-column workspace'
      },
      cta: {
        download: 'Download',
        docs: 'Documentation',
        github: 'GitHub ↗'
      },
      plat: 'Windows x64 · macOS (Apple Silicon) · Linux x64 · MIT Licensed',
      stage: {
        ariaLabel: 'Switch real application screenshots',
        tabs: [
          {
            id: 'hero',
            label: '3-Column Workspace',
            badge: 'SSH + Pool',
            src: '/shots/hero.png',
            caption: 'Permanent activity rail, custom connection folders and a unified 40px multi-tab terminal bar'
          },
          {
            id: 'sftp',
            label: 'SFTP & Inline Editor',
            badge: 'Monaco',
            src: '/shots/sftp.png',
            caption: 'Browse remote directories over the shared SSH connection and edit config files directly in place'
          },
          {
            id: 'agent',
            label: 'Agent Hub & Call Log',
            badge: '/mcp · /api',
            src: '/shots/agent.png',
            caption: 'Loopback-only 127.0.0.1 listener with one-click Agent Guide copy and live tool audit records'
          },
          {
            id: 'connection',
            label: 'Unified 5-Protocol Form',
            badge: '5 Protocols',
            src: '/shots/connection.png',
            caption: 'Configure SSH, Telnet, Serial, VNC and RDP in one modal, paste ssh commands or import ssh_config'
          }
        ]
      },
      stats: [
        {
          value: '5',
          label: 'Remote Protocols',
          note: 'SSH · Telnet · Serial · VNC · RDP'
        },
        {
          value: '36',
          label: 'Agent Tools',
          note: 'Connections, PTY, Exec, SFTP, Desktop & Recording'
        },
        {
          value: '127.0.0.1',
          label: 'Dual Loopback APIs',
          note: 'Standard /mcp plus stateless /api'
        },
        {
          value: '0',
          label: 'Telemetry or Cloud',
          note: 'Local safeStorage encryption, zero tracking'
        }
      ],
      headings: {
        tracks: 'One dark desktop foundation across terminals, desktops, execution and files',
        arch: 'Dual loopback architecture: standard /mcp and stateless /api',
        shots: 'Real application views',
        steps: 'From first connection to seamless agent handoff',
        privacy: 'Local-first security boundaries',
        compare: 'Where workflows break — and how TermPilot keeps them whole',
        specs: 'Technical specifications & source build',
        changelog: 'Recent releases',
        faqs: 'Frequently asked questions',
        final: 'Download TermPilot and let your agent continue from your screen'
      },
      arch: {
        sub: 'Every control call stays strictly on 127.0.0.1, operating the exact same authenticated SSH connection pool and embedded desktop tabs.',
        mcpTitle: 'Standard MCP Clients (/mcp)',
        mcpClients: 'Claude Code · Codex · Cursor · Kimi Code · WorkBuddy · CodeBuddy',
        mcpDesc: 'Streamable HTTP MCP server exposing 36 tools across 7 families. Copy the Agent Guide in Settings so your agent configures itself automatically.',
        coreTitle: 'TermPilot Main Process Core',
        coreItems: [
          'Shared SSH pool multiplexing PTY, concurrent Exec and SFTP',
          'Embedded official IronRDP (WASM) and noVNC canvases',
          'In-window user confirmation gate for destructive actions',
          'System keychain safeStorage + AES-256-GCM fallback'
        ],
        apiTitle: 'Local CLI & SDK Interface (/api)',
        apiClients: 'termpilot status · tools · schema · call --json',
        apiDesc: 'Dedicated stateless JSON endpoints returning structured ok / data / text fields. Auto-launches TermPilot if closed and reads local credentials directly.'
      },
      tracks: [
        {
          key: 'connect',
          badge: 'SSH · Telnet · Serial · Reverse',
          title: 'Three-Column Connection Hub',
          summary: 'A permanent narrow activity rail paired with a collapsible drawer keeps dozens of hosts organized cleanly.',
          points: [
            'SSH with password or key, multi-hop jumps (ssh -J), ProxyCommand and ~/.ssh/config import',
            'One-click privacy toggle masks real host addresses across sidebar, tabs and status bar',
            'Smart label deduplication and automatic port badges for multi-port GPU gateways',
            'Loopback-only 127.0.0.1 reverse shell listener for NAT-isolated machines'
          ]
        },
        {
          key: 'desktop',
          badge: 'IronRDP WASM · noVNC · AT-SPI',
          title: 'Embedded Graphical Desktops',
          summary: 'VNC and RDP render right inside the tab bar with bidirectional clipboard sync and pixel-accurate agent control.',
          points: [
            'Official Devolutions IronRDP WASM client fixes xrdp 0.9/0.10 blank screens, plus optional FreeRDP',
            'Adaptive OKLCH 100px coordinate grids with shotId scaling survive window resizes cleanly',
            'Two-way text clipboard sync, CJK IME takeover and automatic clipboard paste for non-ASCII',
            'Auto, Quality, Balanced and Speed modes with a live top-bar bandwidth gauge'
          ]
        },
        {
          key: 'operate',
          badge: 'term_exec · term_pty · Safety Gate',
          title: 'Shared Live Session Handoff',
          summary: 'Sign in and pass 2FA yourself; your assistant continues on the unbroken session without asking for secrets.',
          points: [
            'Concurrent term_exec channels with raw split stdout/stderr and protocol-level exit codes',
            'Named sessions preserve cd working directories and exported variables across calls',
            'term_pty and term_write drive interactive TUIs, menus and installers right on screen',
            'File deletions and risky commands pause in the window until you click Allow'
          ]
        },
        {
          key: 'transfer',
          badge: 'SFTP · Inline Editor · 512 MB',
          title: 'SFTP & In-Place File Editing',
          summary: 'The file drawer shares the terminal SSH session — zero drops and zero second dials on one-shot jump hosts.',
          points: [
            'Upload, download, mkdir, rename and delete remote files up to 512 MB',
            'Double-click text files (<= 1.5 MB) to edit in place, press Ctrl+S to save and jump back to terminal',
            'Per-connection file channel reuse mode prevents rejected second dials on bastion hosts',
            'Optional automatic fallback to internal-sftp when targets lack an SFTP subsystem'
          ]
        }
      ],
      shots: [
        {
          src: '/shots/hero.png',
          title: '3-Column Workspace & Tabs',
          text: 'Custom folders, host privacy toggle and unified 40px multi-tab terminal bar.'
        },
        {
          src: '/shots/sftp.png',
          title: 'SFTP Tree & Built-in Editor',
          text: 'Expand remote directories and edit configuration files inline over the shared SSH session.'
        },
        {
          src: '/shots/agent.png',
          title: 'Agent Hub & Call Log',
          text: 'Inspect 127.0.0.1 listener status, copy the Agent Guide and review live tool executions.'
        },
        {
          src: '/shots/import.png',
          title: 'Import from ssh_config',
          text: 'Select an existing Host entry to auto-populate address, user, port and ProxyJump.'
        }
      ],
      steps: [
        {
          code: 'conn-*',
          title: 'Create or import',
          text: 'Fill the unified form, paste a full ssh command or import Hosts from ~/.ssh/config. Secrets encrypt locally.'
        },
        {
          code: 'term-* / view-*',
          title: 'Sign in once',
          text: 'Double-click to open a terminal or embedded RDP / VNC desktop. Multi-hop jumps chain automatically.'
        },
        {
          code: 'Copy Guide',
          title: 'Connect your agent',
          text: 'Copy the Agent Guide from the sidebar or Settings so your assistant registers /mcp and installs the Skill.'
        },
        {
          code: 'term_exec',
          title: 'Automate & interact',
          text: 'Use term_exec for clean structured automation, or term_pty and desktop_actions for live interactive work.'
        },
        {
          code: 'Ctrl+S',
          title: 'Transfer & edit inline',
          text: 'Browse remote directories in the SFTP drawer, upload artifacts or edit config files directly in place.'
        },
        {
          code: 'term_reconnect',
          title: 'Recover cleanly',
          text: 'Tabs, remarks and scrollback persist across restarts; term_reconnect restores dropped sessions in place.'
        }
      ],
      privacy: [
        {
          title: 'Local Keychain Encryption',
          text: 'Passwords and passphrases are encrypted via Electron safeStorage into local SQLite (%APPDATA%\\TermPilot\\termpilot.db on Windows), with an automatic 0600 AES-256-GCM fallback on minimal Linux sessions. No tool ever returns plaintext secrets.'
        },
        {
          title: 'Loopback-Only Listeners',
          text: 'Both /mcp and /api bind strictly to 127.0.0.1 and verify the random Bearer token stored in local mcp.json on every request — unreachable from your LAN or the internet.'
        },
        {
          title: 'Zero Telemetry',
          text: 'No analytics, no cloud accounts and no background crash uploads. The single outbound HTTP check runs only when you click “Check for updates” in Settings.'
        }
      ],
      compare: {
        cols: ['Manual ssh CLI', 'Classic GUI Terminal', 'Agent Dials SSH Alone', 'TermPilot'],
        rows: [
          [
            'Sign-in & 2FA',
            'Retype or rely on ssh-agent',
            'Saved profile, manual login',
            'Agent needs raw keys or passwords',
            'You sign in; secrets stay local'
          ],
          [
            'Mid-task Prompts',
            'Manual typing only',
            'Manual typing only',
            'Hangs on interactive wizards or sudo',
            'Human or agent types on live screen'
          ],
          [
            'Session Continuity',
            'Same shell window',
            'Agent cannot join open window',
            'Frequent reconnects lose cwd & env',
            'Same pooled SSH & desktop session'
          ],
          [
            'Remote GUI Control',
            'None',
            'Separate external client',
            'Custom screenshot glue required',
            'Embedded IronRDP / noVNC + 100px grid'
          ],
          [
            'Safety Gate',
            'Manual',
            'Manual',
            'Unchecked background commands',
            'In-window approval modal for risky ops'
          ]
        ]
      },
      specs: [
        ['Protocols', 'SSH (forward + 127.0.0.1 reverse shell) / Telnet / Serial / VNC / RDP'],
        ['Terminal Engine', 'xterm.js with WebGL; unified 40px tab bar; smart Ctrl+C copy-or-interrupt'],
        ['Graphical Desktop', 'Embedded noVNC & official Devolutions IronRDP (WASM), optional native FreeRDP; two-way clipboard'],
        ['Vision & A11y', 'OKLCH / APCA adaptive 100px coordinate grids, shotId resolution scaling, Linux AT-SPI tree'],
        ['SSH Multiplexing', 'Single login shared across PTY tabs, concurrent exec channels and SFTP'],
        ['Secret Storage', 'OS keychain via safeStorage + automatic Linux AES-256-GCM (0600) fallback'],
        ['Agent Interfaces', 'Standard /mcp (36 tools) + stateless /api (Go CLI termpilot & SDKs)'],
        ['Platforms', 'Windows x64 · macOS (Apple Silicon) · Linux x64 (Ubuntu 22.04+, glibc >= 2.35)'],
        ['License', 'MIT (bundles noVNC MPL-2.0 and IronRDP MIT / Apache-2.0 license notices)']
      ],
      changelog: [
        {
          version: '0.11.1',
          items: [
            'Added native ProxyJump parameters to connection_create and connection_update (jump, jumpConnection, reuseTargetSecret and multi-hop) with private-key fallback',
            'Added recursive directory and batch queue transfers to SFTP, plus native background job hosting, promoteOnTimeout and incremental polling in term_exec',
            'Upgraded compose-mode term_screenshot to render offscreen without modal occlusion, and added logical cols width locking (40–300) for wide tables'
          ]
        },
        {
          version: '0.11.0',
          items: [
            'Redesigned 3-column workspace (Connections / Remote Files / Agent Hub) with custom folders and one-click host privacy masking',
            'Unified 40px title-tab bar saving vertical space, plus a quick Back-to-Terminal button in the remote editor',
            'Decoupled stateless /api endpoints for the termpilot CLI & SDKs while keeping /mcp strictly standard; reduced main bundle size by 45%'
          ]
        },
        {
          version: '0.10.0',
          items: [
            'Replaced community ironrdp-wasm with Devolutions official IronRDP web-client, fixing xrdp 0.9.x blank screens and tearing',
            'Added automatic remote clipboard paste for non-ASCII RDP input and exponential-backoff session reconnect',
            'Added desktop_close and full memory reclamation when closing desktop tabs (36 total tools)'
          ]
        }
      ],
      faqs: [
        {
          q: 'Where are passwords stored, and can my AI agent read them?',
          a: 'Secrets are encrypted via Electron safeStorage using your OS keychain and stored in local SQLite (%APPDATA%\\TermPilot\\termpilot.db on Windows). They are decrypted only momentarily in the main process while dialing. Neither /mcp nor /api ever returns passwords.'
        },
        {
          q: 'What is the difference between /mcp and /api?',
          a: '/mcp speaks standard Streamable HTTP MCP for AI clients such as Claude Code, Codex and Cursor. /api provides stateless JSON endpoints (/api/status, /api/tools, /api/schema, /api/call) for the bundled termpilot CLI and custom scripts. Both share the same 36 tools and local Bearer token.'
        },
        {
          q: 'Does TermPilot work with single-authorization jump / bastion hosts?',
          a: 'Yes. Alongside ssh -J multi-hop and ProxyCommand, you can set a connection’s File Channel to “Reuse terminal connection” under Advanced so PTYs, term_exec and SFTP all ride the first authenticated SSH connection.'
        },
        {
          q: 'How does an agent click accurately and type CJK text in VNC or RDP?',
          a: 'desktop_screenshot overlays an adaptive 100px coordinate grid and returns a shotId. Passing shotId to desktop_click scales coordinates automatically even if the window resized. For long CJK strings, desktop_type supports method=clipboard.'
        },
        {
          q: 'What Linux distributions are supported?',
          a: 'Official Linux x64 builds target Ubuntu 22.04 (glibc >= 2.35), running cleanly on Ubuntu 22.04 / 24.04 and compatible distros. On minimal desktops without a system keyring, secrets fall back automatically to local-secrets.key (AES-256-GCM, mode 0600).'
        },
        {
          q: 'Why does Windows or macOS warn that the installer is unsigned?',
          a: 'Open-source release binaries are not code-signed. On Windows choose “More info → Run anyway” in SmartScreen; on macOS right-click the app in Finder and choose “Open”, or build from source in three commands.'
        }
      ],
      oss: {
        title: 'Build from Source',
        copy: 'Copy',
        copied: 'Copied',
        lead: 'Source code lives at ',
        tail: '. Pushes to main run type-checking and builds; version tags build and publish installers across Windows, macOS and Linux.'
      },
      links: {
        changelogMore: 'Full release notes',
        changelogRepo: 'GitHub CHANGELOG.md ↗'
      },
      final: {
        win: 'Windows x64',
        mac: 'macOS (arm64)',
        linux: 'Linux x64',
        all: 'All downloads & backup notes',
        fine: 'MIT Licensed · Unsigned open-source builds · Copyright © 2026 xy200303'
      }
    },
    download: {
      table: {
        platform: 'Platform',
        installer: 'Installer',
        portable: 'Portable / Alt',
        altFormat: 'Also available',
        windows: 'Windows x64',
        mac: 'macOS (Apple Silicon)',
        linux: 'Linux x64'
      }
    }
  }
}
