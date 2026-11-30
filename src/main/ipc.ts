import { app, BrowserWindow, clipboard, ClipboardItem, dialog, ipcMain, shell } from 'electron'
import { t as mt } from './i18n'
import { setMainLocale } from './i18n'
import { resolveUiLocale } from '../shared/types'
import { randomBytes } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { pruneScreenshots } from './services/screenshotFiles'
import { IPC } from '../shared/ipc-channels'
import {
  MCP_HOST,
  type CaptureRect,
  type CaptureReply,
  type RecordReply,
  type TermLinesReply,
  type TermModeReply,
  type Appearance,
  type McpSettingsInput,
  type RemoteFile,
  type SessionInput,
  type SshConfigHost,
  type TermCreateOptions
} from '../shared/types'
import type { StorageService } from './services/StorageService'
import type { TerminalService } from './services/TerminalService'
import type { ReverseListenerService } from './services/ReverseListenerService'
import type { McpService } from './services/McpService'
import type { SftpService } from './services/SftpService'
import type { ExecService } from './services/ExecService'
import type { SshPool } from './services/SshPool'
import type { DesktopService } from './services/desktop/DesktopService'
import type { DesktopAgentService } from './services/desktop/DesktopAgentService'
import type { DesktopAgentInput, DesktopAgentReply } from '../shared/desktop-agent'
import { buildAgentGuide } from './services/AgentConfigService'
import { listSerialPorts } from './services/transport/serial'
import { checkUpdate, releaseUrl } from './update-check'
import { paintFromContents } from './window-chrome'
import { readConcreteHosts, sshConfigPath } from './ssh-config-file'

/** ssh_config 里的 ~ 展开成本机绝对路径，私钥字段才能直接用 */
function expandHome(path: string): string {
  const norm = path.replace(/\\/g, '/')
  if (norm === '~') return homedir()
  if (norm.startsWith('~/')) return join(homedir(), norm.slice(2))
  return path
}

/** 注册主进程 IPC handler（白名单，渲染进程只能调这些） */
export function registerIpc(
  storage: StorageService,
  terminal: TerminalService,
  reverse: ReverseListenerService,
  sftp: SftpService,
  exec: ExecService,
  sshPool: SshPool,
  mcp: McpService,
  desktop: DesktopService,
  desktopAgent: DesktopAgentService
): void {
  // ------------------------------------------------------------ 会话 CRUD
  ipcMain.handle(IPC.sessionList, () => storage.list())

  ipcMain.handle(IPC.sessionCreate, (_e, input: SessionInput) => storage.create(input))

  ipcMain.handle(IPC.sessionUpdate, (_e, id: string, patch: SessionInput) => {
    const prev = storage.list().find((item) => item.id === id)
    const updated = storage.update(id, patch)
    if (
      prev &&
      (prev.host !== patch.host ||
        prev.port !== patch.port ||
        prev.username !== patch.username ||
        prev.authType !== patch.authType ||
        prev.keyPath !== patch.keyPath ||
        patch.secret !== undefined ||
        prev.jumpHost !== (patch.jumpHost ?? '') ||
        prev.sftpMode !== patch.sftpMode)
    ) {
      sftp.close(id)
      exec.close(id)
    }
    return updated
  })

  ipcMain.handle(IPC.sessionDelete, (_e, id: string) => {
    reverse.stop(id)
    sftp.close(id)
    exec.close(id)
    desktop.closeSession(id)
    sshPool.drop(id)
    return storage.delete(id)
  })

  ipcMain.handle(IPC.sessionDuplicate, (_e, id: string) => storage.duplicate(id))

  // 手动导入：读取 ~/.ssh/config 里的具体 Host。只读不写。
  ipcMain.handle(IPC.sessionSshConfigHosts, (): SshConfigHost[] => {
    const file = sshConfigPath()
    if (!existsSync(file)) return []
    try {
      return readConcreteHosts(readFileSync(file, 'utf8')).map((host) => ({
        alias: host.alias,
        hostName: host.fields.hostName,
        port: host.fields.port,
        username: host.fields.username,
        identityFiles: host.fields.identityFiles.map(expandHome),
        jumps: host.fields.jumps,
        proxyCommand: host.fields.proxyCommand
      }))
    } catch (error) {
      console.error(mt('ipc.ssh_config_failed'), error)
      return []
    }
  })

  // 本机串口：连接表单下拉选择用
  ipcMain.handle(IPC.serialList, () => listSerialPorts())

  ipcMain.handle(IPC.hostNoteList, () => storage.listHostNotes())

  ipcMain.handle(IPC.hostNoteSet, (_e, hostKey: string, remark: string) => storage.setHostNote(hostKey, remark))

  // -------------------------------------------------------------- 终端
  ipcMain.handle(IPC.termSaved, () => terminal.saved())

  ipcMain.handle(IPC.termHistory, (_e, termId: string) =>
    typeof termId === 'string' ? terminal.history(termId) : { text: '' }
  )

  ipcMain.on(IPC.termScrollSave, (_e, termId: string, text: string) => {
    if (typeof termId === 'string' && typeof text === 'string') terminal.saveScrollback(termId, text)
  })

  ipcMain.handle(IPC.termCreate, (_e, opts: TermCreateOptions) => terminal.create(opts))

  ipcMain.on(IPC.termBindView, (_e, termId: string) => {
    if (typeof termId === 'string') terminal.bindView(termId)
  })

  ipcMain.on(IPC.termInput, (_e, termId: string, data: string) => {
    terminal.input(termId, data)
  })

  ipcMain.on(IPC.termResize, (_e, termId: string, cols: number, rows: number) =>
    terminal.resize(termId, cols, rows)
  )

  ipcMain.on(IPC.termLabel, (_e, termId: string, patch: unknown) => {
    if (typeof termId !== 'string' || !patch || typeof patch !== 'object') return
    const body = patch as { title?: unknown; remark?: unknown }
    terminal.setLabel(termId, {
      ...(typeof body.title === 'string' ? { title: body.title } : {}),
      ...(typeof body.remark === 'string' ? { remark: body.remark } : {})
    })
  })

  ipcMain.on(IPC.termClose, (_e, termId: string) => {
    terminal.close(termId)
  })

  // --------------------------------------------------------------- SFTP
  ipcMain.handle(IPC.sftpList, (_e, sessionId: string, dir: string) => sftp.list(sessionId, dir))

  ipcMain.handle(IPC.sftpMkdir, (_e, sessionId: string, dir: string, name: string) =>
    sftp.mkdir(sessionId, dir, name)
  )

  ipcMain.handle(IPC.sftpRemove, (_e, sessionId: string, path: string, kind: RemoteFile['kind']) =>
    sftp.remove(sessionId, path, kind)
  )

  ipcMain.handle(IPC.sftpUpload, (_e, sessionId: string, dir: string) => sftp.upload(sessionId, dir))

  ipcMain.handle(IPC.sftpRename, (_e, sessionId: string, from: string, to: string) =>
    sftp.rename(sessionId, from, to)
  )

  ipcMain.handle(IPC.sftpDownload, (_e, sessionId: string, file: RemoteFile) =>
    sftp.download(sessionId, file)
  )

  ipcMain.handle(IPC.sftpRead, (_e, sessionId: string, path: string) => sftp.readText(sessionId, path))

  ipcMain.handle(IPC.sftpWrite, (_e, sessionId: string, path: string, text: string) =>
    sftp.writeText(sessionId, path, text)
  )

  // --------------------------------------------------------------- MCP
  ipcMain.handle(IPC.appLocale, () => app.getLocale())
  ipcMain.handle(IPC.appearanceGet, () => storage.getAppearance())

  ipcMain.handle(IPC.appearanceSave, (event, input: Appearance) => {
    const saved = storage.saveAppearance(input)
    setMainLocale(resolveUiLocale(saved.language, app.getLocale()))
    paintFromContents(event.sender, saved.app)
    return saved
  })

  ipcMain.handle(IPC.mcpGet, () => storage.getMcpSettings())

  ipcMain.handle(IPC.mcpAudit, () => storage.listAudit())

  ipcMain.handle(IPC.mcpAgentGuide, (_event, input?: McpSettingsInput) => {
    const saved = storage.getMcpSettings()
    const port = input?.port ?? saved.port
    const token = input?.token ?? saved.token
    const enabled = input?.enabled ?? saved.enabled
    const skillFile = app.isPackaged
      ? join(process.resourcesPath, 'skills', 'termpilot', 'SKILL.md')
      : join(app.getAppPath(), 'skills', 'termpilot', 'SKILL.md')
    return buildAgentGuide({
      url: `http://${MCP_HOST}:${port}/mcp`,
      token,
      enabled,
      skillFile
    })
  })

  ipcMain.handle(IPC.mcpSave, async (_e, input: McpSettingsInput) => {
    const settings = storage.saveMcpSettings(input)
    await mcp.apply(settings)
    return settings
  })

  ipcMain.handle(IPC.mcpState, () => mcp.state())

  ipcMain.on(IPC.mcpBound, (_e, termId: string) => terminal.markBound(termId))

  ipcMain.on(IPC.mcpConfirmReply, (_e, id: string, ok: boolean) => mcp.resolveConfirm(id, Boolean(ok)))

  ipcMain.handle(IPC.capturePage, async (event, rect: CaptureRect) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    if (!win) throw new Error(mt('ipc.window_capture'))
    assertRect(rect, win.getContentSize())
    const image = await event.sender.capturePage(rect)
    return new Uint8Array(image.toPNG())
  })

  ipcMain.handle(IPC.captureSave, (_event, pngs: Uint8Array[]) => {
    if (!Array.isArray(pngs) || pngs.length === 0 || pngs.length > 40) {
      throw new Error(mt('ipc.no_screenshot'))
    }
    const dir = screenshotsDir()
    mkdirSync(dir, { recursive: true })
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, '').replace('T', '-')
    const batch = randomBytes(3).toString('hex')
    const written = pngs.map((png, index) => {
      const file = join(dir, `${stamp}-${batch}-${String(index + 1).padStart(2, '0')}.png`)
      writeFileSync(file, Buffer.from(png))
      return file
    })
    pruneScreenshots()
    return written
  })

  ipcMain.handle(IPC.captureReveal, (_event, file: string) => {
    shell.showItemInFolder(assertScreenshot(file))
  })

  ipcMain.handle(IPC.captureCopy, async (_event, file: string) => {
    const bytes = readFileSync(assertScreenshot(file))
    await clipboard.write([
      new ClipboardItem({
        'image/png': new Blob([bytes], { type: 'image/png' })
      })
    ])
  })

  ipcMain.handle(IPC.captureRead, (_event, file: string) => {
    return readFileSync(assertScreenshot(file)).toString('base64')
  })

  ipcMain.on(IPC.captureReply, (_event, result: CaptureReply) => mcp.resolveCapture(result))
  ipcMain.on(IPC.recordReply, (_event, result: RecordReply) => mcp.resolveRecord(result))
  ipcMain.on(IPC.termLinesReply, (_event, result: TermLinesReply) => mcp.resolveLines(result))
  ipcMain.on(IPC.termModeReply, (_event, result: TermModeReply) => mcp.resolveMode(result))

  // ---------------------------------------------------------- 图形桌面
  ipcMain.handle(IPC.desktopOpen, (_event, viewId: string, sessionId: string) => desktop.open(viewId, sessionId))
  ipcMain.handle(IPC.desktopClose, (_event, viewId: string) => desktop.close(viewId))
  ipcMain.handle(IPC.desktopClipboardRead, () => clipboard.readText())
  ipcMain.handle(IPC.desktopClipboardWrite, (event, text: string) => {
    // 远端剪贴板注入要读 navigator.clipboard，Chromium 要求文档有焦点
    BrowserWindow.fromWebContents(event.sender)?.focus()
    clipboard.writeText(text)
  })
  ipcMain.handle(IPC.desktopMetrics, (_event, viewId: string) => desktop.metrics(viewId))
  let rdpWasm: Buffer | null = null
  ipcMain.handle(IPC.desktopRdpWasm, () => {
    if (!rdpWasm) {
      const file = app.isPackaged
        ? join(process.resourcesPath, 'ironrdp_web_bg.wasm')
        : join(app.getAppPath(), 'vendor', 'iron-remote-desktop-rdp', 'ironrdp_web_bg.wasm')
      rdpWasm = readFileSync(file)
    }
    return rdpWasm
  })
  ipcMain.handle(IPC.desktopAgent, (_event, viewId: string, input: DesktopAgentInput) =>
    desktopAgent.run(viewId, input)
  )
  ipcMain.on(IPC.desktopAgentReply, (_event, reply: DesktopAgentReply) => desktopAgent.resolve(reply))

  // ---------------------------------------------------------- 反向监听
  ipcMain.handle(IPC.reverseStart, (_e, sessionId: string) => {
    const session = storage.list().find((s) => s.id === sessionId)
    if (!session || session.mode !== 'reverse' || !session.listenPort) {
      throw new Error(mt('ipc.not_reverse'))
    }
    reverse.start(sessionId, session.listenPort)
  })

  ipcMain.handle(IPC.reverseStop, (_e, sessionId: string) => reverse.stop(sessionId))

  ipcMain.handle(IPC.appVersion, () => app.getVersion())
  ipcMain.handle(IPC.appCheckUpdate, () => checkUpdate())
  ipcMain.handle(IPC.appOpenRelease, (_e, url: string) => {
    const target = releaseUrl(url)
    if (!target) throw new Error(mt('ipc.not_release_page'))
    return shell.openExternal(target)
  })

  ipcMain.handle(IPC.appPickKeyFile, async () => {
    const picked = await dialog.showOpenDialog({
      title: mt('ipc.pick_key'),
      defaultPath: join(homedir(), '.ssh'),
      properties: ['openFile', 'showHiddenFiles']
    })
    return picked.canceled || picked.filePaths.length === 0 ? null : picked.filePaths[0]
  })
}

function screenshotsDir(): string {
  return join(app.getPath('userData'), 'screenshots')
}

function assertScreenshot(file: string): string {
  const dir = resolve(screenshotsDir())
  const target = resolve(file)
  const rel = relative(dir, target)
  if (!rel || rel.startsWith('..')) throw new Error(mt('ipc.not_saved_shot'))
  return target
}

function assertRect(rect: CaptureRect, contentSize: number[]): void {
  const width = contentSize[0] ?? 0
  const height = contentSize[1] ?? 0
  const ok =
    Number.isFinite(rect.x) &&
    Number.isFinite(rect.y) &&
    rect.x >= 0 &&
    rect.y >= 0 &&
    rect.width >= 2 &&
    rect.height >= 2 &&
    rect.width <= 4000 &&
    rect.height <= 4000 &&
    rect.x + rect.width <= width + 1 &&
    rect.y + rect.height <= height + 1
  if (!ok) throw new Error(mt('ipc.region_outside'))
}