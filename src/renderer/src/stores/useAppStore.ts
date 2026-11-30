import { create } from 'zustand'
import {
  MCP_DEFAULT_PORT,
  type Appearance,
  type ConnectMode,
  type DesktopStatusEvent,
  type McpOpenTab,
  type McpRuntime,
  type McpSettings,
  type McpSettingsInput,
  type ReverseIncoming,
  type ReverseListenState,
  type SessionConfig,
  type SessionInput,
  type SessionStatus,
  type Tab,
  type TermStatusEvent,
  resolveUiLocale
} from '../../../shared/types'
import { isDesktopProtocol, type SessionProtocol } from '../../../shared/protocol'
import { newTermId, newViewId } from '../../../shared/ids'
import { dropBuffer, editorKey } from '../editor/editorBuffers'
import i18n from '../i18n'
import { terminalPool } from '../terminal/TerminalPool'
import { applyAppearance, readCachedAppearance, resolveAppTheme, type ResolvedAppTheme } from '../theme/applyAppearance'

const MASK_STORAGE_KEY = 'termpilot.maskHosts'

function readStoredMask(): boolean {
  try {
    return typeof localStorage !== 'undefined' && localStorage.getItem(MASK_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

/** 隐私打码：隐藏 IPv4 前三段与域名前缀，保留末段以便本人区分机器。 */
export function maskHost(host: string, masked: boolean): string {
  const trimmed = host.trim()
  if (!masked || !trimmed) return trimmed
  const ipv4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(trimmed)
  if (ipv4) return `***.***.***.${ipv4[4]}`
  if (trimmed.includes(':')) return '****:****'
  const parts = trimmed.split('.')
  if (parts.length >= 3) return `***.${parts.slice(-2).join('.')}`
  if (parts.length === 2) return `***.${parts[1]}`
  return '***'
}

export function maskInlineText(text: string, masked: boolean): string {
  if (!masked || !text) return text
  return text.replace(/\b(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})\b/g, '***.***.***.$4')
}

export interface EditorTab {
  key: string
  sessionId: string
  path: string
  name: string
  /** 斜体预览：再单击别的文件会替换它 */
  preview: boolean
  dirty: boolean
}

interface TermState {
  status: SessionStatus | 'error'
  error?: string
}

interface AppState {
  sessions: SessionConfig[]
  /** 主机地址归一化后的备注，同一台机器上的连接共用 */
  hostNotes: Record<string, string>
  /** 每个终端（标签）的连接状态 */
  termState: Record<string, TermState>
  /** 图形桌面标签状态 */
  desktopState: Record<string, TermState>
  /** 内嵌桌面手动重连递增序号 */
  desktopEpoch: Record<string, number>
  tabs: Tab[]
  activeTabId: string | null

  /** 隐私模式：隐藏真实主机地址 */
  maskHosts: boolean
  /** 界面语言，由系统 locale + 外观设置合成 */
  locale: 'zh' | 'en'
  /** 桌面性能浮层 */
  desktopPerformance: boolean
  /** 哪些桌面标签开着「中文键盘」接管 */
  desktopIme: Record<string, boolean>
  /** 侧边栏页：连接树 / 远程文件树 / Agent 协同 */
  sidebarPane: 'connect' | 'files' | 'agent'
  /** 树节点折叠，key 为 folder / expand-win */
  collapsedGroups: Record<string, boolean>
  search: string
  /** 文件树跟随的会话 */
  selectedSessionId: string | null
  /** 当前连接下打开的远程文件。和会话标签分开，按机器保留。 */
  editorTabs: EditorTab[]
  /** 正在看的文件。null 表示回到这台机器的终端。 */
  activeEditorKey: string | null
  /** 反向监听运行状态 */
  listeners: Record<string, ReverseListenState>

  /** 会话编辑弹窗。host 表示在这台机器下再加一条连接，group 表示默认归入该分组 */
  editing:
    | null
    | { action: 'create'; mode: ConnectMode; protocol?: SessionProtocol; host?: string; port?: number; group?: string }
    | { action: 'edit'; session: SessionConfig }
  settingsOpen: boolean
  appearance: Appearance
  /** 跟随系统时，这里是当前真正用上的浅色或深色。 */
  resolvedApp: ResolvedAppTheme
  mcp: McpSettings | null
  mcpRuntime: McpRuntime
  notice: string | null

  loadSessions: () => Promise<void>
  loadWindows: () => Promise<void>
  setHostNote: (hostKey: string, remark: string) => Promise<void>
  loadAppearance: () => Promise<void>
  setAppearance: (patch: Partial<Appearance>) => Promise<void>
  syncSystemTheme: () => void
  loadMcp: () => Promise<void>
  onMcpState: (state: McpRuntime) => void
  onMcpOpenTab: (tab: McpOpenTab) => void
  onMcpCloseTab: (termId: string) => void
  onSessionsChanged: (sessions: SessionConfig[]) => void
  saveMcp: (input: McpSettingsInput) => Promise<void>
  setSettingsOpen: (open: boolean) => void
  setNotice: (notice: string | null) => void
  saveSession: (id: string | null, input: SessionInput) => Promise<void>
  deleteSession: (id: string) => Promise<void>
  duplicateSessions: (ids: string[]) => Promise<void>

  openSessionTab: (session: SessionConfig, fresh?: boolean) => void
  openLocalTab: () => void
  closeTab: (tabId: string) => void
  closeOtherTabs: (keepTabId: string) => void
  closeAllTabs: () => void
  reconnectTab: (tabId: string) => void
  renameTab: (tabId: string, title: string) => void
  setTabRemark: (tabId: string, remark: string) => void
  setSessionRemark: (session: SessionConfig, remark: string) => Promise<void>
  setSessionGroup: (session: SessionConfig, group: string) => Promise<void>
  renameSessionGroup: (oldGroup: string, newGroup: string) => Promise<void>
  setActiveTab: (tabId: string) => void
  toggleListen: (session: SessionConfig) => Promise<void>
  /** 主进程终端状态事件入口（App 中订阅一次） */
  onTermStatus: (e: TermStatusEvent) => void
  onDesktopStatus: (e: DesktopStatusEvent) => void
  onTermMeta: (e: { termId: string; title: string; remark: string }) => void
  onReverseState: (e: ReverseListenState) => void
  onReverseIncoming: (e: ReverseIncoming) => void

  toggleMaskHosts: () => void
  toggleDesktopPerformance: () => void
  setDesktopIme: (viewId: string, active: boolean) => void
  setSidebarPane: (pane: 'connect' | 'files' | 'agent') => void
  toggleGroup: (group: string) => void
  selectSession: (id: string) => void
  openRemoteEditor: (sessionId: string, file: { path: string; name: string }, pin?: boolean) => void
  closeEditorTab: (key: string) => void
  activateEditorTab: (key: string | null) => void
  setEditorDirty: (key: string, dirty: boolean) => void
  pinEditorTab: (key: string) => void
  setSearch: (v: string) => void
  setEditing: (
    v:
      | null
      | { action: 'create'; mode: ConnectMode; protocol?: SessionProtocol; host?: string; port?: number; group?: string }
      | { action: 'edit'; session: SessionConfig }
  ) => void
}

let noticeTimer: ReturnType<typeof setTimeout> | undefined
let restoredWindows = false
const bootAppearance = readCachedAppearance()

function sessionPatchInput(session: SessionConfig, patch: Partial<SessionInput>): SessionInput {
  return {
    name: session.name,
    group: session.group,
    protocol: session.protocol,
    mode: session.mode,
    host: session.host,
    port: session.port,
    username: session.username,
    authType: session.authType,
    keyPath: session.keyPath,
    serialPath: session.serialPath,
    baudRate: session.baudRate,
    dataBits: session.dataBits,
    stopBits: session.stopBits,
    parity: session.parity,
    listenPort: session.listenPort,
    remark: session.remark,
    jumpHost: session.jumpHost ?? '',
    jumpPort: session.jumpPort,
    jumpUsername: session.jumpUsername,
    sshOptions: session.sshOptions,
    sftpMode: session.sftpMode,
    desktopOptions: session.desktopOptions,
    ...patch
  }
}

export const useAppStore = create<AppState>((set, get) => ({
  sessions: [],
  hostNotes: {},
  termState: {},
  desktopState: {},
  desktopEpoch: {},
  tabs: [],
  activeTabId: null,
  maskHosts: readStoredMask(),
  locale: resolveUiLocale(
    bootAppearance.language,
    typeof navigator !== 'undefined' ? navigator.language : 'en'
  ),
  desktopPerformance: false,
  desktopIme: {},
  sidebarPane: 'connect',
  collapsedGroups: {},
  search: '',
  selectedSessionId: null,
  editorTabs: [],
  activeEditorKey: null,
  listeners: {},
  editing: null,
  settingsOpen: false,
  appearance: bootAppearance,
  resolvedApp: resolveAppTheme(bootAppearance.app),
  mcp: null,
  mcpRuntime: { running: false, port: MCP_DEFAULT_PORT, clients: 0 },
  notice: null,

  loadSessions: async () => {
    const [sessions, hostNotes] = await Promise.all([window.api.sessions.list(), window.api.hosts.list()])
    set({ sessions, hostNotes })
  },

  loadWindows: async () => {
    if (restoredWindows || get().tabs.length > 0) return
    restoredWindows = true
    const saved = await window.api.term.saved()
    if (saved.length === 0) return
    const tabs: Tab[] = saved.map((term) => ({
      id: term.id,
      sessionId: term.sessionId,
      kind: term.kind,
      title: term.title,
      remark: term.remark
    }))
    const current = tabs[tabs.length - 1]
    set({ tabs, activeTabId: current.id, selectedSessionId: current.sessionId ?? get().selectedSessionId })
    for (const term of saved) {
      window.api.term.create({
        termId: term.id,
        kind: term.kind,
        sessionId: term.sessionId ?? undefined,
        title: term.title,
        cols: 80,
        rows: 24
      })
    }
  },

  setHostNote: async (hostKey, remark) => {
    const hostNotes = await window.api.hosts.setNote(hostKey, remark)
    set({ hostNotes })
  },

  loadAppearance: async () => {
    const [appearance, systemLocale] = await Promise.all([window.api.appearance.get(), window.api.locale()])
    set({ appearance, resolvedApp: applyAppearance(appearance), locale: resolveUiLocale(appearance.language, systemLocale) })
  },

  setAppearance: async (patch) => {
    const prev = get().appearance
    const next = { ...prev, ...patch }
    set({ appearance: next, resolvedApp: applyAppearance(next, false) })
    try {
      const saved = await window.api.appearance.save(next)
      const systemLocale = await window.api.locale()
      set({ appearance: saved, resolvedApp: applyAppearance(saved), locale: resolveUiLocale(saved.language, systemLocale) })
    } catch (error) {
      set({ appearance: prev, resolvedApp: applyAppearance(prev) })
      throw error
    }
  },

  syncSystemTheme: () => {
    if (get().appearance.app !== 'system') return
    set({ resolvedApp: applyAppearance(get().appearance, false) })
  },

  loadMcp: async () => {
    const [mcp, mcpRuntime] = await Promise.all([window.api.mcp.get(), window.api.mcp.state()])
    set({ mcp, mcpRuntime })
  },

  saveMcp: async (input) => {
    const mcp = await window.api.mcp.save(input)
    const mcpRuntime = await window.api.mcp.state()
    set({ mcp, mcpRuntime })
  },

  onMcpState: (mcpRuntime) => set({ mcpRuntime }),

  onMcpOpenTab: (tab) => {
    if (!isDesktopProtocol(tab.kind)) {
      terminalPool.ensure(tab.termId)
      window.api.mcp.bound(tab.termId)
    } else {
      const existing = get().tabs.find((item) => item.sessionId === tab.sessionId && item.kind === tab.kind)
      if (existing?.id === tab.termId) {
        set({ activeTabId: existing.id, selectedSessionId: tab.sessionId })
        return
      }
      if (existing) {
        set({
          tabs: [
            ...get().tabs.filter((item) => item.id !== existing.id),
            { id: tab.termId, sessionId: tab.sessionId, kind: tab.kind, title: tab.title }
          ],
          activeTabId: tab.termId,
          selectedSessionId: tab.sessionId ?? get().selectedSessionId
        })
        return
      }
    }
    if (get().tabs.some((item) => item.id === tab.termId)) {
      set({ activeTabId: tab.termId, selectedSessionId: tab.sessionId })
      return
    }
    set({
      tabs: [
        ...get().tabs,
        { id: tab.termId, sessionId: tab.sessionId, kind: tab.kind, title: tab.title }
      ],
      activeTabId: tab.termId,
      selectedSessionId: tab.sessionId ?? get().selectedSessionId
    })
  },

  onMcpCloseTab: (termId) => {
    if (get().tabs.some((tab) => tab.id === termId)) get().closeTab(termId)
    else terminalPool.dispose(termId)
  },

  onSessionsChanged: (sessions) => {
    const ids = new Set(sessions.map((session) => session.id))
    const selected = get().selectedSessionId
    const staleEditors = get().editorTabs.filter((tab) => !ids.has(tab.sessionId))
    for (const editor of staleEditors) dropBuffer(editor.key)
    const remainingEditors = get().editorTabs.filter((tab) => ids.has(tab.sessionId))
    const activeEditorKey =
      get().activeEditorKey && remainingEditors.some((tab) => tab.key === get().activeEditorKey)
        ? get().activeEditorKey
        : null
    set({
      sessions,
      selectedSessionId: selected && ids.has(selected) ? selected : null,
      editorTabs: remainingEditors,
      activeEditorKey
    })
    for (const tab of get().tabs) {
      if (tab.sessionId && !ids.has(tab.sessionId)) get().closeTab(tab.id)
    }
  },

  setSettingsOpen: (open) => set({ settingsOpen: open }),

  setNotice: (notice) => {
    if (noticeTimer) clearTimeout(noticeTimer)
    set({ notice })
    if (notice) noticeTimer = setTimeout(() => set({ notice: null }), 12000)
  },

  saveSession: async (id, input) => {
    if (id) {
      await window.api.sessions.update(id, input)
    } else {
      await window.api.sessions.create(input)
    }
    await get().loadSessions()
    set({ editing: null })
  },

  deleteSession: async (id) => {
    await window.api.sessions.delete(id)
    for (const editor of get().editorTabs.filter((item) => item.sessionId === id)) {
      dropBuffer(editor.key)
    }
    const remainingEditors = get().editorTabs.filter((item) => item.sessionId !== id)
    set({
      editorTabs: remainingEditors,
      activeEditorKey:
        get().activeEditorKey && remainingEditors.some((item) => item.key === get().activeEditorKey)
          ? get().activeEditorKey
          : null
    })
    for (const t of get().tabs.filter((t) => t.sessionId === id)) {
      get().closeTab(t.id)
    }
    await get().loadSessions()
  },

  duplicateSessions: async (ids) => {
    for (const id of ids) await window.api.sessions.duplicate(id)
    await get().loadSessions()
  },

  openSessionTab: (session, fresh = false) => {
    set({ selectedSessionId: session.id, activeEditorKey: null })
    if ((session.mode ?? 'forward') === 'reverse') {
      void get().toggleListen(session)
      return
    }
    if (isDesktopProtocol(session.protocol)) {
      const kind = session.protocol
      const existing = get().tabs.find((t) => t.sessionId === session.id && t.kind === kind)
      if (existing) {
        set({ activeTabId: existing.id })
        return
      }
      const tab: Tab = {
        id: newViewId(),
        sessionId: session.id,
        kind,
        title: i18n.t('common.desktop', { defaultValue: 'Desktop' })
      }
      set({ tabs: [...get().tabs, tab], activeTabId: tab.id })
      // 内嵌 VNC / IronRDP 在各自视图挂载时建立连接；仅原生 FreeRDP 进程在此处直接拉起
      if (session.protocol === 'rdp' && session.desktopOptions?.nativeClient) {
        void window.api.desktop.open(tab.id, session.id).catch((error) => {
          get().onDesktopStatus({
            viewId: tab.id,
            sessionId: session.id,
            status: 'error',
            message: error instanceof Error ? error.message : String(error)
          })
        })
      }
      return
    }
    if (!fresh) {
      const existing = get().tabs.find((t) => t.sessionId === session.id && t.kind === 'ssh')
      if (existing) {
        set({ activeTabId: existing.id })
        return
      }
    }
    const count = get().tabs.filter((t) => t.sessionId === session.id && t.kind === 'ssh').length
    const tab: Tab = {
      id: newTermId(),
      sessionId: session.id,
      kind: 'ssh',
      title: i18n.t('common.window_number', { defaultValue: 'Window {{n}}', n: count + 1 })
    }
    set({ tabs: [...get().tabs, tab], activeTabId: tab.id })
    window.api.term.create({
      termId: tab.id,
      kind: 'ssh',
      sessionId: session.id,
      title: tab.title,
      cols: 80,
      rows: 24
    })
  },

  openLocalTab: () => {
    const count = get().tabs.filter((t) => t.kind === 'local').length
    const tab: Tab = {
      id: newTermId(),
      sessionId: null,
      kind: 'local',
      title: i18n.t('common.window_number', { defaultValue: 'Window {{n}}', n: count + 1 })
    }
    set({ tabs: [...get().tabs, tab], activeTabId: tab.id, activeEditorKey: null })
    window.api.term.create({ termId: tab.id, kind: 'local', title: tab.title, cols: 80, rows: 24 })
  },

  renameTab: (tabId, title) => {
    const name = title.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (!name) return
    set({ tabs: get().tabs.map((tab) => (tab.id === tabId ? { ...tab, title: name } : tab)) })
    window.api.term.label(tabId, { title: name })
  },

  setTabRemark: (tabId, remark) => {
    const text = remark.replace(/\s+/g, ' ').trim().slice(0, 200)
    set({ tabs: get().tabs.map((tab) => (tab.id === tabId ? { ...tab, remark: text } : tab)) })
    window.api.term.label(tabId, { remark: text })
  },

  setSessionRemark: async (session, remark) => {
    const text = remark.replace(/\s+/g, ' ').trim().slice(0, 200)
    if (text === (session.remark ?? '').trim()) return
    await window.api.sessions.update(session.id, sessionPatchInput(session, { remark: text }))
    await get().loadSessions()
  },

  setSessionGroup: async (session, group) => {
    const next = group.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (next === (session.group ?? '').trim()) return
    await window.api.sessions.update(session.id, sessionPatchInput(session, { group: next }))
    await get().loadSessions()
  },

  renameSessionGroup: async (oldGroup, newGroup) => {
    const from = oldGroup.trim()
    const to = newGroup.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (!from || from === to) return
    const targets = get().sessions.filter((s) => (s.group ?? '').trim() === from)
    await Promise.all(
      targets.map((session) => window.api.sessions.update(session.id, sessionPatchInput(session, { group: to })))
    )
    if (targets.length > 0) await get().loadSessions()
  },

  reconnectTab: (tabId) => {
    const tab = get().tabs.find((item) => item.id === tabId)
    if (!tab || tab.kind === 'reverse') return
    set({
      activeTabId: tabId,
      selectedSessionId: tab.sessionId ?? get().selectedSessionId,
      activeEditorKey: null
    })
    if (isDesktopProtocol(tab.kind)) {
      if (!tab.sessionId) return
      const session = get().sessions.find((s) => s.id === tab.sessionId)
      if (session?.protocol === 'rdp' && session.desktopOptions?.nativeClient) {
        void window.api.desktop.open(tab.id, tab.sessionId).catch((error) => {
          get().onDesktopStatus({
            viewId: tab.id,
            sessionId: tab.sessionId!,
            status: 'error',
            message: error instanceof Error ? error.message : String(error)
          })
        })
      } else {
        set({ desktopEpoch: { ...get().desktopEpoch, [tabId]: (get().desktopEpoch[tabId] ?? 0) + 1 } })
      }
      return
    }
    const status = get().termState[tabId]?.status
    if (status === 'connected' || status === 'connecting') return
    window.api.term.create({
      termId: tab.id,
      kind: tab.kind,
      sessionId: tab.sessionId ?? undefined,
      title: tab.title,
      cols: 80,
      rows: 24
    })
  },

  closeTab: (tabId) => {
    const tab = get().tabs.find((item) => item.id === tabId)
    const tabs = get().tabs.filter((t) => t.id !== tabId)
    const activeTabId =
      get().activeTabId === tabId ? (tabs[tabs.length - 1]?.id ?? null) : get().activeTabId
    const termState = { ...get().termState }
    delete termState[tabId]
    const desktopState = { ...get().desktopState }
    delete desktopState[tabId]
    const desktopIme = { ...get().desktopIme }
    delete desktopIme[tabId]
    const desktopEpoch = { ...get().desktopEpoch }
    delete desktopEpoch[tabId]
    set({ tabs, activeTabId, termState, desktopState, desktopIme, desktopEpoch })
    if (tab?.kind === 'rdp') void import('../desktop/rdpAgent').then((m) => m.unregisterRdp(tabId))
    if (tab && isDesktopProtocol(tab.kind)) void window.api.desktop.close(tabId)
    else window.api.term.close(tabId)
    terminalPool.dispose(tabId)
  },

  closeOtherTabs: (keepTabId) => {
    for (const tab of [...get().tabs]) {
      if (tab.id !== keepTabId) get().closeTab(tab.id)
    }
  },

  closeAllTabs: () => {
    for (const tab of [...get().tabs]) {
      get().closeTab(tab.id)
    }
  },

  setActiveTab: (tabId) => {
    const tab = get().tabs.find((t) => t.id === tabId)
    set({
      activeTabId: tabId,
      selectedSessionId: tab?.sessionId ?? get().selectedSessionId,
      activeEditorKey: null
    })
  },

  toggleListen: async (session) => {
    const cur = get().listeners[session.id]
    try {
      if (cur?.listening) await window.api.reverse.stop(session.id)
      else await window.api.reverse.start(session.id)
    } catch (e) {
      set({
        listeners: {
          ...get().listeners,
          [session.id]: {
            sessionId: session.id,
            listening: false,
            port: session.listenPort ?? 0,
            peers: 0,
            error: e instanceof Error ? e.message : String(e)
          }
        }
      })
    }
  },

  onTermStatus: (e) => {
    set({ termState: { ...get().termState, [e.termId]: { status: e.status, error: e.error } } })
    if (e.status === 'error' && e.error) {
      terminalPool.write(e.termId, `\r\n\x1b[1;31m✗ ${e.error}\x1b[0m\r\n`)
    }
  },

  onDesktopStatus: (e) => {
    set({ desktopState: { ...get().desktopState, [e.viewId]: { status: e.status, error: e.message } } })
  },

  onTermMeta: (e) => {
    set({
      tabs: get().tabs.map((tab) => (tab.id === e.termId ? { ...tab, title: e.title || tab.title, remark: e.remark } : tab))
    })
  },

  onReverseState: (e) => set({ listeners: { ...get().listeners, [e.sessionId]: e } }),

  onReverseIncoming: (e) => {
    terminalPool.ensure(e.termId)
    if (get().tabs.some((t) => t.id === e.termId)) {
      set({ activeTabId: e.termId, selectedSessionId: e.sessionId })
      return
    }
    const n = get().tabs.filter((tab) => tab.sessionId === e.sessionId && tab.kind === 'reverse').length + 1
    const tab: Tab = {
      id: e.termId,
      sessionId: e.sessionId,
      kind: 'reverse',
      title: i18n.t('common.window_number', { defaultValue: 'Window {{n}}', n }),
      remark: e.peer
    }
    set({
      tabs: [...get().tabs, tab],
      activeTabId: tab.id,
      selectedSessionId: e.sessionId
    })
  },

  toggleMaskHosts: () => {
    const next = !get().maskHosts
    set({ maskHosts: next })
    try {
      localStorage.setItem(MASK_STORAGE_KEY, next ? '1' : '0')
    } catch {
      /* ignore */
    }
  },

  toggleDesktopPerformance: () => set({ desktopPerformance: !get().desktopPerformance }),
  setDesktopIme: (viewId, active) => set({ desktopIme: { ...get().desktopIme, [viewId]: active } }),
  setSidebarPane: (pane) => set({ sidebarPane: pane }),
  toggleGroup: (group) =>
    set({ collapsedGroups: { ...get().collapsedGroups, [group]: !get().collapsedGroups[group] } }),
  selectSession: (id) => set({ selectedSessionId: id }),
  openRemoteEditor: (sessionId, file, pin = false) => {
    const key = editorKey(sessionId, file.path)
    const tabs = get().editorTabs
    const existing = tabs.find((t) => t.key === key)
    if (existing) {
      set({
        editorTabs: tabs.map((t) => (t.key === key && pin ? { ...t, preview: false } : t)),
        activeEditorKey: key
      })
      return
    }
    let next = tabs
    if (!pin) {
      const preview = next.find((t) => t.sessionId === sessionId && t.preview && !t.dirty)
      if (preview) {
        dropBuffer(preview.key)
        next = next.filter((t) => t.key !== preview.key)
      }
    }
    set({
      editorTabs: [
        ...next,
        { key, sessionId, path: file.path, name: file.name, preview: !pin, dirty: false }
      ],
      activeEditorKey: key
    })
  },
  closeEditorTab: (key) => {
    dropBuffer(key)
    const current = get().editorTabs.find((t) => t.key === key)
    const tabs = get().editorTabs.filter((t) => t.key !== key)
    const sibling = tabs.filter((t) => t.sessionId === current?.sessionId)
    set({
      editorTabs: tabs,
      activeEditorKey: get().activeEditorKey === key ? (sibling.at(-1)?.key ?? null) : get().activeEditorKey
    })
  },
  activateEditorTab: (key) => set({ activeEditorKey: key }),
  setEditorDirty: (key, dirty) =>
    set({
      editorTabs: get().editorTabs.map((t) => (t.key === key && t.dirty !== dirty ? { ...t, dirty } : t))
    }),
  pinEditorTab: (key) =>
    set({
      editorTabs: get().editorTabs.map((t) => (t.key === key && t.preview ? { ...t, preview: false } : t))
    }),
  setSearch: (v) => set({ search: v }),
  setEditing: (v) => set({ editing: v })
}))
