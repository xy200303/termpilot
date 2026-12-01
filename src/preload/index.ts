import { contextBridge, ipcRenderer } from 'electron'
import { IPC } from '../shared/ipc-channels'
import type {
  CaptureRect,
  CaptureReply,
  CaptureRun,
  DesktopMetrics,
  DesktopOpenResult,
  DesktopStatusEvent,
  McpAuditEntry,
  McpConfirmRequest,
  McpOpenTab,
  McpRuntime,
  RecordReply,
  RecordStart,
  RecordStop,
  RemoteFile,
  SftpInstallEvent,
  ReverseIncoming,
  ReverseListenState,
  Appearance,
  McpSettingsInput,
  SessionConfig,
  SessionInput,
  SshConfigHost,
  SerialPortInfo,
  SavedTerm,
  TermCreateOptions,
  TermDataEvent,
  TermLinesReply,
  TermLinesRun,
  TermModeReply,
  TermModeRun,
  TermMetaEvent,
  TermStatusEvent,
  UpdateCheck
} from '../shared/types'
import type { DesktopAgentInput, DesktopAgentReply } from '../shared/desktop-agent'

/**
 * 渲染进程唯一可见的 API 白名单。
 * 不暴露 ipcRenderer 本体，不暴露任何文件/进程能力。
 */
const api = {
  platform: process.platform,
  sessions: {
    list: () => ipcRenderer.invoke(IPC.sessionList),
    create: (input: SessionInput) => ipcRenderer.invoke(IPC.sessionCreate, input),
    update: (id: string, patch: SessionInput) => ipcRenderer.invoke(IPC.sessionUpdate, id, patch),
    delete: (id: string) => ipcRenderer.invoke(IPC.sessionDelete, id),
    duplicate: (id: string) => ipcRenderer.invoke(IPC.sessionDuplicate, id) as Promise<SessionConfig | null>,
    sshConfigHosts: () => ipcRenderer.invoke(IPC.sessionSshConfigHosts) as Promise<SshConfigHost[]>,
    onChanged: (cb: (sessions: SessionConfig[]) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, sessions: SessionConfig[]) => cb(sessions)
      ipcRenderer.on(IPC.sessionChanged, listener)
      return () => {
        ipcRenderer.removeListener(IPC.sessionChanged, listener)
      }
    }
  },
  hosts: {
    list: () => ipcRenderer.invoke(IPC.hostNoteList) as Promise<Record<string, string>>,
    setNote: (hostKey: string, remark: string) =>
      ipcRenderer.invoke(IPC.hostNoteSet, hostKey, remark) as Promise<Record<string, string>>
  },
  serial: {
    list: () => ipcRenderer.invoke(IPC.serialList) as Promise<SerialPortInfo[]>
  },
  term: {
    saved: () => ipcRenderer.invoke(IPC.termSaved) as Promise<SavedTerm[]>,
    history: (termId: string) =>
      ipcRenderer.invoke(IPC.termHistory, termId) as Promise<{ text: string }>,
    saveScrollback: (termId: string, text: string) => ipcRenderer.send(IPC.termScrollSave, termId, text),
    bindView: (termId: string) => ipcRenderer.send(IPC.termBindView, termId),
    create: (opts: TermCreateOptions) => ipcRenderer.invoke(IPC.termCreate, opts),
    input: (termId: string, data: string) => ipcRenderer.send(IPC.termInput, termId, data),
    resize: (termId: string, cols: number, rows: number) =>
      ipcRenderer.send(IPC.termResize, termId, cols, rows),
    close: (termId: string) => ipcRenderer.send(IPC.termClose, termId),
    label: (termId: string, patch: { title?: string; remark?: string }) =>
      ipcRenderer.send(IPC.termLabel, termId, patch),
    onMeta: (cb: (e: TermMetaEvent) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, event: TermMetaEvent) => cb(event)
      ipcRenderer.on(IPC.termMeta, listener)
      return () => {
        ipcRenderer.removeListener(IPC.termMeta, listener)
      }
    },
    onCols: (cb: (e: { termId: string; cols: number }) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, event: { termId: string; cols: number }) => cb(event)
      ipcRenderer.on(IPC.termCols, listener)
      return () => {
        ipcRenderer.removeListener(IPC.termCols, listener)
      }
    },
    /** 订阅终端输出，返回取消订阅函数 */
    onData: (cb: (termId: string, data: Uint8Array) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, p: TermDataEvent) => cb(p.termId, p.data)
      ipcRenderer.on(IPC.termData, listener)
      return () => {
        ipcRenderer.removeListener(IPC.termData, listener)
      }
    },
    /** 订阅终端状态变化，返回取消订阅函数 */
    onStatus: (cb: (e: TermStatusEvent) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, p: TermStatusEvent) => cb(p)
      ipcRenderer.on(IPC.termStatus, listener)
      return () => {
        ipcRenderer.removeListener(IPC.termStatus, listener)
      }
    },
    linesReply: (result: TermLinesReply) => ipcRenderer.send(IPC.termLinesReply, result),
    onLines: (cb: (job: TermLinesRun) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, job: TermLinesRun) => cb(job)
      ipcRenderer.on(IPC.termLines, listener)
      return () => {
        ipcRenderer.removeListener(IPC.termLines, listener)
      }
    },
    modeReply: (result: TermModeReply) => ipcRenderer.send(IPC.termModeReply, result),
    onMode: (cb: (job: TermModeRun) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, job: TermModeRun) => cb(job)
      ipcRenderer.on(IPC.termMode, listener)
      return () => {
        ipcRenderer.removeListener(IPC.termMode, listener)
      }
    }
  },
  sftp: {
    list: (sessionId: string, dir: string) =>
      ipcRenderer.invoke(IPC.sftpList, sessionId, dir) as Promise<{
        path: string
        entries: RemoteFile[]
      }>,
    mkdir: (sessionId: string, dir: string, name: string) =>
      ipcRenderer.invoke(IPC.sftpMkdir, sessionId, dir, name),
    remove: (sessionId: string, path: string, kind: RemoteFile['kind']) =>
      ipcRenderer.invoke(IPC.sftpRemove, sessionId, path, kind),
    upload: (sessionId: string, dir: string) =>
      ipcRenderer.invoke(IPC.sftpUpload, sessionId, dir) as Promise<number>,
    rename: (sessionId: string, from: string, to: string) =>
      ipcRenderer.invoke(IPC.sftpRename, sessionId, from, to),
    download: (sessionId: string, file: RemoteFile) =>
      ipcRenderer.invoke(IPC.sftpDownload, sessionId, file) as Promise<boolean>,
    read: (sessionId: string, path: string) =>
      ipcRenderer.invoke(IPC.sftpRead, sessionId, path) as Promise<string>,
    write: (sessionId: string, path: string, text: string) =>
      ipcRenderer.invoke(IPC.sftpWrite, sessionId, path, text),
    onInstall: (cb: (event: SftpInstallEvent) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, event: SftpInstallEvent) => cb(event)
      ipcRenderer.on(IPC.sftpInstall, listener)
      return () => {
        ipcRenderer.removeListener(IPC.sftpInstall, listener)
      }
    }
  },
  appearance: {
    get: () => ipcRenderer.invoke(IPC.appearanceGet) as Promise<Appearance>,
    save: (input: Appearance) => ipcRenderer.invoke(IPC.appearanceSave, input) as Promise<Appearance>
  },
  locale: () => ipcRenderer.invoke(IPC.appLocale) as Promise<string>,
  mcp: {
    get: () => ipcRenderer.invoke(IPC.mcpGet),
    audit: () => ipcRenderer.invoke(IPC.mcpAudit) as Promise<McpAuditEntry[]>,
    guide: (input?: McpSettingsInput) => ipcRenderer.invoke(IPC.mcpAgentGuide, input) as Promise<string>,
    save: (input: McpSettingsInput) => ipcRenderer.invoke(IPC.mcpSave, input),
    state: () => ipcRenderer.invoke(IPC.mcpState) as Promise<McpRuntime>,
    bound: (termId: string) => ipcRenderer.send(IPC.mcpBound, termId),
    confirm: (id: string, ok: boolean) => ipcRenderer.send(IPC.mcpConfirmReply, id, ok),
    onState: (cb: (state: McpRuntime) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, state: McpRuntime) => cb(state)
      ipcRenderer.on(IPC.mcpStateEvent, listener)
      return () => {
        ipcRenderer.removeListener(IPC.mcpStateEvent, listener)
      }
    },
    onOpenTab: (cb: (tab: McpOpenTab) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, tab: McpOpenTab) => cb(tab)
      ipcRenderer.on(IPC.mcpOpenTab, listener)
      return () => {
        ipcRenderer.removeListener(IPC.mcpOpenTab, listener)
      }
    },
    onCloseTab: (cb: (termId: string) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, termId: string) => cb(termId)
      ipcRenderer.on(IPC.mcpCloseTab, listener)
      return () => {
        ipcRenderer.removeListener(IPC.mcpCloseTab, listener)
      }
    },
    onConfirm: (cb: (request: McpConfirmRequest) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, request: McpConfirmRequest) => cb(request)
      ipcRenderer.on(IPC.mcpConfirm, listener)
      return () => {
        ipcRenderer.removeListener(IPC.mcpConfirm, listener)
      }
    }
  },
  capture: {
    page: (rect: CaptureRect) => ipcRenderer.invoke(IPC.capturePage, rect) as Promise<Uint8Array>,
    save: (pngs: Uint8Array[]) => ipcRenderer.invoke(IPC.captureSave, pngs) as Promise<string[]>,
    reveal: (file: string) => ipcRenderer.invoke(IPC.captureReveal, file) as Promise<void>,
    copy: (file: string) => ipcRenderer.invoke(IPC.captureCopy, file) as Promise<void>,
    read: (file: string) => ipcRenderer.invoke(IPC.captureRead, file) as Promise<string>,
    reply: (result: CaptureReply) => ipcRenderer.send(IPC.captureReply, result),
    onRun: (cb: (job: CaptureRun) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, job: CaptureRun) => cb(job)
      ipcRenderer.on(IPC.captureRun, listener)
      return () => {
        ipcRenderer.removeListener(IPC.captureRun, listener)
      }
    }
  },
  record: {
    onStart: (cb: (job: RecordStart) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, job: RecordStart) => cb(job)
      ipcRenderer.on(IPC.recordStart, listener)
      return () => {
        ipcRenderer.removeListener(IPC.recordStart, listener)
      }
    },
    onStop: (cb: (job: RecordStop) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, job: RecordStop) => cb(job)
      ipcRenderer.on(IPC.recordStop, listener)
      return () => {
        ipcRenderer.removeListener(IPC.recordStop, listener)
      }
    },
    reply: (reply: RecordReply) => ipcRenderer.send(IPC.recordReply, reply)
  },
  desktop: {
    open: (viewId: string, sessionId: string) =>
      ipcRenderer.invoke(IPC.desktopOpen, viewId, sessionId) as Promise<DesktopOpenResult>,
    close: (viewId: string) => ipcRenderer.invoke(IPC.desktopClose, viewId) as Promise<void>,
    clipboard: {
      read: () => ipcRenderer.invoke(IPC.desktopClipboardRead) as Promise<string>,
      write: (text: string) => ipcRenderer.invoke(IPC.desktopClipboardWrite, text) as Promise<void>
    },
    metrics: (viewId: string) => ipcRenderer.invoke(IPC.desktopMetrics, viewId) as Promise<DesktopMetrics | null>,
    rdpWasm: () => ipcRenderer.invoke(IPC.desktopRdpWasm) as Promise<Uint8Array>,
    agent: {
      run: (viewId: string, input: DesktopAgentInput) =>
        ipcRenderer.invoke(IPC.desktopAgent, viewId, input) as Promise<string>,
      reply: (reply: DesktopAgentReply) => ipcRenderer.send(IPC.desktopAgentReply, reply),
      onRun: (cb: (job: { id: string; viewId: string; input: DesktopAgentInput; protocol: string }) => void) => {
        const listener = (_e: Electron.IpcRendererEvent, job: { id: string; viewId: string; input: DesktopAgentInput; protocol: string }) => cb(job)
        ipcRenderer.on(IPC.desktopAgentRun, listener)
        return () => {
          ipcRenderer.removeListener(IPC.desktopAgentRun, listener)
        }
      }
    },
    onStatus: (cb: (event: DesktopStatusEvent) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, event: DesktopStatusEvent) => cb(event)
      ipcRenderer.on(IPC.desktopStatus, listener)
      return () => {
        ipcRenderer.removeListener(IPC.desktopStatus, listener)
      }
    }
  },
  reverse: {
    start: (sessionId: string) => ipcRenderer.invoke(IPC.reverseStart, sessionId),
    stop: (sessionId: string) => ipcRenderer.invoke(IPC.reverseStop, sessionId),
    onState: (cb: (e: ReverseListenState) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, p: ReverseListenState) => cb(p)
      ipcRenderer.on(IPC.reverseState, listener)
      return () => {
        ipcRenderer.removeListener(IPC.reverseState, listener)
      }
    },
    onIncoming: (cb: (e: ReverseIncoming) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, p: ReverseIncoming) => cb(p)
      ipcRenderer.on(IPC.reverseIncoming, listener)
      return () => {
        ipcRenderer.removeListener(IPC.reverseIncoming, listener)
      }
    }
  },
  app: {
    version: () => ipcRenderer.invoke(IPC.appVersion) as Promise<string>,
    checkUpdate: () => ipcRenderer.invoke(IPC.appCheckUpdate) as Promise<UpdateCheck>,
    openRelease: (url: string) => ipcRenderer.invoke(IPC.appOpenRelease, url) as Promise<void>,
    pickKeyFile: () => ipcRenderer.invoke(IPC.appPickKeyFile) as Promise<string | null>
  }
}

export type Api = typeof api

contextBridge.exposeInMainWorld('api', api)
