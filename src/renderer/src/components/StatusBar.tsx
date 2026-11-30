import { Badge } from '@/components/ui/badge'
import { useSidebar } from '@/components/ui/sidebar'
import { cn } from '@/lib/utils'
import { isDesktopProtocol, protocolLabel } from '../../../shared/protocol'
import { maskHost, maskInlineText, useAppStore } from '../stores/useAppStore'
import { useT } from '../i18n'

/** 底部状态栏：精确反映 SSH / 串口 / Telnet / 图形桌面 / 反向监听状态，并支持一键唤起 Agent 协同面板。 */
export function StatusBar() {
  const t = useT()
  const { setOpen } = useSidebar()
  const tabs = useAppStore((s) => s.tabs)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const sessions = useAppStore((s) => s.sessions)
  const termState = useAppStore((s) => s.termState)
  const desktopState = useAppStore((s) => s.desktopState)
  const listeners = useAppStore((s) => s.listeners)
  const maskHosts = useAppStore((s) => s.maskHosts)
  const mcp = useAppStore((s) => s.mcp)
  const mcpRuntime = useAppStore((s) => s.mcpRuntime)
  const notice = useAppStore((s) => s.notice)
  const setSidebarPane = useAppStore((s) => s.setSidebarPane)

  const tab = tabs.find((item) => item.id === activeTabId)
  const session = tab?.sessionId ? sessions.find((s) => s.id === tab.sessionId) : null
  const isDesktop = Boolean(tab && isDesktopProtocol(tab.kind))
  const state = tab ? (isDesktop ? desktopState[tab.id] : termState[tab.id]) : undefined

  let statusText = t('status.ready')
  if (tab?.kind === 'reverse') {
    const connected = state?.status === 'connected'
    const listen = session ? listeners[session.id] : undefined
    if (connected) {
      const peer = tab.remark ? ` · ${maskInlineText(tab.remark, maskHosts)}` : ''
      statusText = `${t('status.reverse_shell_connected')}${peer}`
    } else if (listen?.listening && session?.listenPort) {
      statusText = `${t('form.reverse_listener')} · 127.0.0.1:${session.listenPort}`
    } else {
      statusText = t('status.reverse_connection_closed')
    }
  } else if (tab?.kind === 'local') {
    statusText = state?.status === 'connected' ? t('sidebar.local_terminal') : t('status.local_terminal_not_connected')
  } else if (tab) {
    const protocol = session?.protocol ?? (isDesktop ? tab.kind : 'ssh')
    const hostDisplay = session ? maskHost(session.host, maskHosts) : ''
    switch (state?.status) {
      case 'connected': {
        if (protocol === 'serial') {
          const detail = [session?.serialPath ?? '', session?.baudRate ? `${session.baudRate} bps` : '']
            .filter(Boolean)
            .join(' · ')
          statusText = `${t('form.serial')} ${detail}`.trim()
        } else if (protocol === 'telnet' || protocol === 'rdp' || protocol === 'vnc') {
          statusText = `${t(protocolLabel(protocol))} ${hostDisplay}${session?.port ? `:${session.port}` : ''}`.trim()
        } else {
          statusText = `${t('form.ssh')} ${session ? `${session.username}@${hostDisplay}:${session.port}` : ''}`.trim()
        }
        break
      }
      case 'connecting': {
        const target = protocol === 'serial' ? (session?.serialPath ?? '') : hostDisplay
        statusText = `${t('status.connecting_to')} ${target}…`
        break
      }
      case 'error':
        statusText = maskInlineText(state.error ?? t('status.connection_failed'), maskHosts)
        break
      default:
        statusText = t('status.not_connected')
    }
  }

  let mcpText = t('status.mcp_disabled')
  if (mcp?.enabled) {
    if (mcpRuntime.running && mcpRuntime.clients > 0) mcpText = `${t('status.mcp_clients')} ${mcpRuntime.clients}`
    else if (mcpRuntime.running) mcpText = t('status.mcp_listening')
    else if (mcpRuntime.error) mcpText = t('status.mcp_failed_to_start')
    else mcpText = t('status.mcp_not_running')
  }

  const liveDot =
    tab?.kind === 'local'
      ? state?.status === 'connected'
      : state?.status === 'connected'

  return (
    <footer className="flex h-7 shrink-0 items-center gap-2 border-t bg-muted/40 px-3 text-xs text-muted-foreground select-none">
      {tab && !notice && (
        <span
          className={cn(
            'size-1.5 shrink-0 rounded-full',
            liveDot
              ? 'bg-primary'
              : state?.status === 'connecting'
                ? 'animate-pulse bg-muted-foreground'
                : state?.status === 'error'
                  ? 'bg-destructive'
                  : 'bg-muted-foreground/40'
          )}
        />
      )}
      <span className="min-w-0 truncate" title={notice ?? undefined}>
        {notice ?? statusText}
      </span>
      <button
        type="button"
        className="ml-auto shrink-0 cursor-pointer"
        title={mcpRuntime.error || t('sidebar.agent_hub')}
        onClick={() => {
          setSidebarPane('agent')
          setOpen(true)
        }}
      >
        <Badge variant={mcpRuntime.running ? 'secondary' : 'outline'}>{mcpText}</Badge>
      </button>
    </footer>
  )
}
