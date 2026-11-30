import { lazy, Suspense, useCallback, useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import {
  Blocks,
  Cable,
  Check,
  ChevronRight,
  Copy,
  Eye,
  EyeOff,
  Folder,
  FolderOpen,
  FolderPlus,
  Monitor,
  MonitorUp,
  Network,
  Plus,
  Radio,
  RefreshCw,
  ScreenShare,
  Search,
  Server,
  Settings,
  TerminalSquare,
  X
} from 'lucide-react'
import { SidebarContent, useSidebar } from '@/components/ui/sidebar'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { maskHost, maskInlineText, useAppStore } from '../stores/useAppStore'
import { useT } from '../i18n'
import { connectionAgentPrompt, copyAgentPrompt, termAgentPrompt } from '../agentPrompt'
import { hostKeyOf } from '../../../shared/host-key'
import { openAfterMenu, RemarkDialog } from './RemarkDialog'
import { MCP_HOST, type ConnectMode, type McpAuditEntry, type SessionConfig, type Tab } from '../../../shared/types'
import type { SessionProtocol } from '../../../shared/protocol'

const FileTree = lazy(() => import('./FileTree').then((m) => ({ default: m.FileTree })))

const REPO_URL = 'https://github.com/xy200303/termpilot'
const GROUPS_STORAGE_KEY = 'termpilot.customGroups'

const drag = { WebkitAppRegion: 'drag' } as CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties

function openRepo() {
  window.open(REPO_URL, '_blank')
}

function readCustomGroups(): string[] {
  try {
    const raw = localStorage.getItem(GROUPS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed.filter((v): v is string => typeof v === 'string' && v.trim().length > 0) : []
  } catch {
    return []
  }
}

function writeCustomGroups(groups: string[]) {
  try {
    localStorage.setItem(GROUPS_STORAGE_KEY, JSON.stringify([...new Set(groups.map((g) => g.trim()).filter(Boolean))]))
  } catch {
    /* ignore storage quota errors */
  }
}

function BrandMark(props: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={props.className} aria-hidden>
      <rect width="64" height="64" rx="16" fill="#243044" />
      <path
        d="M20 24.5 31 32 20 39.5"
        fill="none"
        stroke="#E6EDF5"
        strokeWidth="2.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x="35" y="36.2" width="8" height="3.2" rx="0.6" fill="#C4A574" />
    </svg>
  )
}

function GithubMark() {
  return (
    <svg viewBox="0 0 16 16" className="size-4" aria-hidden>
      <path
        fill="currentColor"
        d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8"
      />
    </svg>
  )
}

type SidebarPaneId = 'connect' | 'files' | 'agent'

function ActivityButton(props: {
  active: boolean
  label: string
  badgeDot?: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className="relative flex w-full items-center justify-center">
          {props.active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[2.5px] rounded-r bg-primary" />}
          <Button
            variant={props.active ? 'secondary' : 'ghost'}
            size="icon-sm"
            aria-label={props.label}
            className={cn('relative', !props.active && 'text-muted-foreground hover:text-sidebar-foreground')}
            onClick={props.onClick}
          >
            {props.children}
            {props.badgeDot && (
              <span className="absolute top-1 right-1 size-1.5 rounded-full bg-primary ring-2 ring-sidebar" />
            )}
          </Button>
        </div>
      </TooltipTrigger>
      <TooltipContent side="right">{props.label}</TooltipContent>
    </Tooltip>
  )
}

/**
 * 三栏式侧边导航：
 * 第 1 栏为常驻 48px 活动图标栏（连接 / 文件 / Agent 协同）；
 * 第 2 栏为可折叠功能抽屉，收起状态由 SidebarProvider 统一管理（Ctrl+B 或再次点击当前图标收起）。
 */
export function AppSidebar() {
  const t = useT()
  const { open, setOpen } = useSidebar()
  const pane = useAppStore((s) => s.sidebarPane)
  const setPane = useAppStore((s) => s.setSidebarPane)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const setEditing = useAppStore((s) => s.setEditing)
  const openLocalTab = useAppStore((s) => s.openLocalTab)
  const mcpRuntime = useAppStore((s) => s.mcpRuntime)
  const masked = useAppStore((s) => s.maskHosts)
  const toggleMask = useAppStore((s) => s.toggleMaskHosts)

  const [customGroups, setCustomGroups] = useState<string[]>(readCustomGroups)
  const [creatingGroup, setCreatingGroup] = useState(false)

  const addCustomGroup = useCallback((name: string) => {
    const clean = name.replace(/\s+/g, ' ').trim().slice(0, 80)
    if (!clean) return
    setCustomGroups((prev) => {
      const next = [...new Set([...prev, clean])]
      writeCustomGroups(next)
      return next
    })
  }, [])

  const replaceCustomGroup = useCallback((from: string, to: string) => {
    setCustomGroups((prev) => {
      const filtered = prev.filter((g) => g !== from)
      const next = to ? [...new Set([...filtered, to])] : filtered
      writeCustomGroups(next)
      return next
    })
  }, [])

  const selectPane = (target: SidebarPaneId) => {
    if (open && pane === target) {
      setOpen(false)
    } else {
      setPane(target)
      setOpen(true)
    }
  }

  const drawerTitle =
    pane === 'connect'
      ? t('sidebar.connection_manager')
      : pane === 'files'
        ? t('sidebar.files')
        : t('sidebar.agent_hub')

  return (
    <div className="flex h-full shrink-0 select-none bg-sidebar text-sidebar-foreground">
      {/* 第 1 栏：常驻窄图标栏 */}
      <nav
        aria-label="TermPilot"
        className="flex h-full w-12 min-w-12 max-w-12 shrink-0 flex-col items-center border-r bg-sidebar"
      >
        <div className="flex h-10 w-full shrink-0 items-center justify-center border-b" style={drag}>
          <BrandMark className="size-6 rounded-[6px]" />
        </div>

        <div className="flex min-h-0 flex-1 flex-col items-center gap-1 py-2 w-full">
          <ActivityButton
            active={open && pane === 'connect'}
            label={t('sidebar.connection_manager')}
            onClick={() => selectPane('connect')}
          >
            <Server />
          </ActivityButton>
          <ActivityButton
            active={open && pane === 'files'}
            label={t('sidebar.files')}
            onClick={() => selectPane('files')}
          >
            <Folder />
          </ActivityButton>
          <ActivityButton
            active={open && pane === 'agent'}
            label={t('sidebar.agent_hub')}
            badgeDot={mcpRuntime.running}
            onClick={() => selectPane('agent')}
          >
            <Blocks />
          </ActivityButton>

          <div className="mt-auto flex flex-col items-center gap-1 w-full">
            <ActivityButton active={false} label="GitHub" onClick={openRepo}>
              <GithubMark />
            </ActivityButton>
            <ActivityButton
              active={false}
              label={t('sidebar.settings')}
              onClick={() => setSettingsOpen(true)}
            >
              <Settings />
            </ActivityButton>
          </div>
        </div>
      </nav>

      {/* 第 2 栏：可折叠上下文抽屉 */}
      <aside
        className={cn(
          'flex h-full shrink-0 flex-col overflow-hidden bg-sidebar transition-[width] duration-150',
          open ? 'w-64 min-w-64 max-w-64 border-r' : 'w-0 min-w-0 max-w-0 border-r-0'
        )}
      >
        {open && (
          <>
            <div className="flex h-10 shrink-0 items-center gap-1 border-b px-2.5" style={drag}>
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium text-sidebar-foreground">
                {drawerTitle}
              </span>
              <div className="flex items-center gap-0.5" style={noDrag}>
                {pane === 'connect' && (
                  <>
                    <Button
                      variant="ghost"
                      size="icon-xs"
                      title={masked ? t('sidebar.show_addresses') : t('sidebar.mask_addresses')}
                      className={cn('text-muted-foreground hover:text-sidebar-foreground', masked && 'text-primary')}
                      onClick={toggleMask}
                    >
                      {masked ? <EyeOff /> : <Eye />}
                    </Button>
                    <NewConnectionMenu
                      onNewSession={(mode, protocol) => setEditing({ action: 'create', mode, protocol })}
                      onNewGroup={() => setCreatingGroup(true)}
                      onNewLocal={openLocalTab}
                    />
                  </>
                )}
                <Button
                  variant="ghost"
                  size="icon-xs"
                  title={t('sidebar.collapse_sidebar')}
                  className="text-muted-foreground hover:text-sidebar-foreground"
                  onClick={() => setOpen(false)}
                >
                  <X />
                </Button>
              </div>
            </div>

            <SidebarContent className="min-w-0 overflow-x-hidden py-1.5">
              {pane === 'connect' ? (
                <ConnectTree
                  masked={masked}
                  customGroups={customGroups}
                  onReplaceCustomGroup={replaceCustomGroup}
                />
              ) : pane === 'files' ? (
                <Suspense fallback={<div className="px-3 py-4 text-xs text-muted-foreground">…</div>}>
                  <FileTree />
                </Suspense>
              ) : (
                <AgentPane />
              )}
            </SidebarContent>
          </>
        )}
      </aside>

      <RemarkDialog
        open={creatingGroup}
        title={t('sidebar.new_group')}
        description={t('sidebar.new_group_hint')}
        initial=""
        placeholder={t('sidebar.group_placeholder')}
        onOpenChange={setCreatingGroup}
        onSave={(value) => {
          setCreatingGroup(false)
          addCustomGroup(value)
        }}
      />
    </div>
  )
}

function NewConnectionMenu(props: {
  onNewSession: (mode: ConnectMode, protocol?: SessionProtocol) => void
  onNewGroup: () => void
  onNewLocal: () => void
}) {
  const t = useT()
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          size="icon-xs"
          title={t('form.new')}
          className="text-muted-foreground hover:text-sidebar-foreground"
        >
          <Plus />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        <DropdownMenuItem onClick={() => props.onNewSession('forward', 'ssh')}>
          <Monitor />
          {t('sidebar.new_ssh')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onNewSession('forward', 'rdp')}>
          <MonitorUp />
          {t('sidebar.new_rdp')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onNewSession('forward', 'vnc')}>
          <ScreenShare />
          {t('sidebar.new_vnc')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onNewSession('forward', 'serial')}>
          <Cable />
          {t('sidebar.new_serial')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onNewSession('forward', 'telnet')}>
          <Network />
          {t('sidebar.new_telnet')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => props.onNewSession('reverse')}>
          <Radio />
          {t('sidebar.new_reverse')}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => openAfterMenu(props.onNewGroup)}>
          <FolderPlus />
          {t('sidebar.new_group')}
        </DropdownMenuItem>
        <DropdownMenuItem onClick={props.onNewLocal}>
          <TerminalSquare />
          {t('sidebar.new_local_terminal')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

type FilterKind = 'all' | 'live' | 'ssh' | 'desktop' | 'other'

function ConnectTree(props: {
  masked: boolean
  customGroups: string[]
  onReplaceCustomGroup: (from: string, to: string) => void
}) {
  const t = useT()
  const sessions = useAppStore((s) => s.sessions)
  const hostNotes = useAppStore((s) => s.hostNotes)
  const search = useAppStore((s) => s.search)
  const setSearch = useAppStore((s) => s.setSearch)
  const tabs = useAppStore((s) => s.tabs)
  const termState = useAppStore((s) => s.termState)
  const desktopState = useAppStore((s) => s.desktopState)
  const listeners = useAppStore((s) => s.listeners)
  const setEditing = useAppStore((s) => s.setEditing)

  const [filter, setFilter] = useState<FilterKind>('all')

  const isSessionLive = useCallback(
    (s: SessionConfig): boolean => {
      if (s.mode === 'reverse') return Boolean(listeners[s.id]?.listening)
      if (s.protocol === 'rdp' || s.protocol === 'vnc') {
        const dt = tabs.find((tab) => tab.sessionId === s.id)
        return Boolean(dt && desktopState[dt.id]?.status === 'connected')
      }
      return tabs.some((tab) => tab.sessionId === s.id && tab.kind !== 'local' && termState[tab.id]?.status === 'connected')
    },
    [desktopState, listeners, tabs, termState]
  )

  /** 检测同一个主机地址下是否配置了多个不同端口（例如算力云网关） */
  const multiPortHosts = useMemo(() => {
    const portsByHost = new Map<string, Set<number>>()
    for (const s of sessions) {
      if (s.mode === 'reverse' || s.protocol === 'serial' || !s.host.trim()) continue
      const key = hostKeyOf(s.host)
      const set = portsByHost.get(key) ?? new Set<number>()
      set.add(s.port)
      portsByHost.set(key, set)
    }
    const multi = new Set<string>()
    for (const [key, ports] of portsByHost) {
      if (ports.size > 1) multi.add(key)
    }
    return multi
  }, [sessions])

  const liveCount = useMemo(() => sessions.filter(isSessionLive).length, [isSessionLive, sessions])
  const hasDesktop = useMemo(() => sessions.some((s) => s.protocol === 'rdp' || s.protocol === 'vnc'), [sessions])
  const hasOther = useMemo(
    () => sessions.some((s) => s.mode === 'reverse' || s.protocol === 'telnet' || s.protocol === 'serial'),
    [sessions]
  )

  const kw = search.trim().toLowerCase()
  const filtered = useMemo(() => {
    return sessions.filter((s) => {
      if (filter === 'live' && !isSessionLive(s)) return false
      if (filter === 'ssh' && !((s.mode ?? 'forward') === 'forward' && (s.protocol ?? 'ssh') === 'ssh')) return false
      if (filter === 'desktop' && s.protocol !== 'rdp' && s.protocol !== 'vnc') return false
      if (filter === 'other' && s.mode !== 'reverse' && s.protocol !== 'telnet' && s.protocol !== 'serial') return false
      if (!kw) return true
      return (
        s.name.toLowerCase().includes(kw) ||
        s.host.toLowerCase().includes(kw) ||
        String(s.port).includes(kw) ||
        s.username.toLowerCase().includes(kw) ||
        (s.group ?? '').toLowerCase().includes(kw) ||
        (s.serialPath ?? '').toLowerCase().includes(kw) ||
        (s.remark ?? '').toLowerCase().includes(kw) ||
        (hostNotes[hostKeyOf(s.host)] ?? '').toLowerCase().includes(kw)
      )
    })
  }, [filter, hostNotes, isSessionLive, kw, sessions])

  const { namedGroups, ungrouped } = useMemo(() => {
    const map = new Map<string, SessionConfig[]>()
    if (!kw && filter === 'all') {
      for (const custom of props.customGroups) {
        const clean = custom.trim()
        if (clean && !map.has(clean)) map.set(clean, [])
      }
    }
    const rest: SessionConfig[] = []
    for (const session of filtered) {
      const groupName = (session.group ?? '').trim()
      if (!groupName) {
        rest.push(session)
        continue
      }
      const list = map.get(groupName)
      if (list) list.push(session)
      else map.set(groupName, [session])
    }
    const sortSessions = (list: SessionConfig[]) =>
      [...list].sort((a, b) => a.name.localeCompare(b.name, 'zh'))

    const sortedGroups = [...map.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], 'zh'))
      .map(([name, items]) => ({ name, sessions: sortSessions(items) }))

    return {
      namedGroups: sortedGroups,
      ungrouped: sortSessions(rest)
    }
  }, [filter, filtered, kw, props.customGroups])

  const locals = tabs.filter((tab) => tab.kind === 'local')

  return (
    <div className="space-y-1.5 px-2">
      {/* 搜索框 */}
      <label className="flex h-7 items-center gap-1.5 rounded-md bg-sidebar-accent px-2 text-muted-foreground">
        <Search className="size-3.5 shrink-0" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('sidebar.search_connections')}
          className="min-w-0 flex-1 bg-transparent text-[12.5px] text-sidebar-foreground outline-none placeholder:text-muted-foreground"
        />
        {search && (
          <button
            type="button"
            onClick={() => setSearch('')}
            className="text-muted-foreground hover:text-sidebar-foreground"
          >
            <X className="size-3" />
          </button>
        )}
      </label>

      {/* 快捷筛选胶囊 */}
      {sessions.length > 0 && (
        <div className="flex flex-wrap items-center gap-1 pb-0.5">
          <FilterPill active={filter === 'all'} onClick={() => setFilter('all')}>
            {t('sidebar.filter_all')} {sessions.length}
          </FilterPill>
          <FilterPill active={filter === 'live'} onClick={() => setFilter('live')}>
            <span className={cn('size-1.5 rounded-full', liveCount > 0 ? 'bg-primary' : 'bg-muted-foreground/50')} />
            {t('sidebar.filter_online')} {liveCount}
          </FilterPill>
          {(hasDesktop || hasOther) && (
            <FilterPill active={filter === 'ssh'} onClick={() => setFilter('ssh')}>
              SSH
            </FilterPill>
          )}
          {hasDesktop && (
            <FilterPill active={filter === 'desktop'} onClick={() => setFilter('desktop')}>
              {t('sidebar.filter_desktop')}
            </FilterPill>
          )}
          {hasOther && (
            <FilterPill active={filter === 'other'} onClick={() => setFilter('other')}>
              {t('sidebar.filter_other')}
            </FilterPill>
          )}
        </div>
      )}

      {/* 空状态 */}
      {filtered.length === 0 && namedGroups.length === 0 ? (
        <div className="py-6 text-center text-xs text-muted-foreground space-y-2">
          <p>{sessions.length === 0 ? t('sidebar.no_connections') : t('sidebar.no_matching_connections')}</p>
          {sessions.length === 0 && (
            <Button
              variant="outline"
              size="xs"
              onClick={() => setEditing({ action: 'create', mode: 'forward', protocol: 'ssh' })}
            >
              <Plus />
              {t('sidebar.new_ssh')}
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-1">
          {namedGroups.map((group) => (
            <GroupFolder
              key={group.name}
              name={group.name}
              isDefault={false}
              sessions={group.sessions}
              masked={props.masked}
              multiPortHosts={multiPortHosts}
              onReplaceCustomGroup={props.onReplaceCustomGroup}
            />
          ))}
          {(ungrouped.length > 0 || namedGroups.length === 0) && (
            <GroupFolder
              name={t('sidebar.default_group')}
              isDefault
              sessions={ungrouped}
              masked={props.masked}
              multiPortHosts={multiPortHosts}
              onReplaceCustomGroup={props.onReplaceCustomGroup}
            />
          )}
        </div>
      )}

      {/* 已打开的本机终端（仅在存在时展示，不白占空行） */}
      {locals.length > 0 && <LocalSection locals={locals} />}
    </div>
  )
}

function FilterPill(props: { active: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={props.onClick}
      className={cn(
        'inline-flex h-5 items-center gap-1 rounded-full px-2 text-[11px] transition-colors',
        props.active
          ? 'bg-primary text-primary-foreground font-medium'
          : 'bg-sidebar-accent/70 text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground'
      )}
    >
      {props.children}
    </button>
  )
}

function GroupFolder(props: {
  name: string
  isDefault: boolean
  sessions: SessionConfig[]
  masked: boolean
  multiPortHosts: Set<string>
  onReplaceCustomGroup: (from: string, to: string) => void
}) {
  const t = useT()
  const key = props.isDefault ? 'folder:__default__' : `folder:${props.name}`
  const open = useAppStore((s) => !(s.collapsedGroups[key] ?? false))
  const toggleGroup = useAppStore((s) => s.toggleGroup)
  const setEditing = useAppStore((s) => s.setEditing)
  const renameSessionGroup = useAppStore((s) => s.renameSessionGroup)
  const [renaming, setRenaming] = useState(false)

  const header = (
    <div className="group/folder flex h-7 min-w-0 items-center gap-1 rounded-md px-1 text-[12.5px] text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground">
      <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
        <ChevronRight className={cn('size-3 shrink-0 transition-transform', open && 'rotate-90')} />
        {open ? <FolderOpen className="size-3.5 shrink-0" /> : <Folder className="size-3.5 shrink-0" />}
        <span className="truncate font-medium">{props.name}</span>
        <span className="shrink-0 text-[11px] text-muted-foreground/80">{props.sessions.length}</span>
      </CollapsibleTrigger>
      <button
        type="button"
        title={t('sidebar.new_in_group')}
        className="flex size-5 shrink-0 items-center justify-center rounded opacity-0 transition-opacity group-hover/folder:opacity-100 hover:bg-background/60"
        onClick={(e) => {
          e.stopPropagation()
          setEditing({
            action: 'create',
            mode: 'forward',
            protocol: 'ssh',
            group: props.isDefault ? '' : props.name
          })
        }}
      >
        <Plus className="size-3" />
      </button>
    </div>
  )

  return (
    <Collapsible className="min-w-0" open={open} onOpenChange={() => toggleGroup(key)}>
      {props.isDefault ? (
        header
      ) : (
        <ContextMenu>
          <ContextMenuTrigger asChild>{header}</ContextMenuTrigger>
          <ContextMenuContent>
            <ContextMenuItem
              onClick={() =>
                setEditing({ action: 'create', mode: 'forward', protocol: 'ssh', group: props.name })
              }
            >
              {t('sidebar.new_in_group')}
            </ContextMenuItem>
            <ContextMenuItem onClick={() => openAfterMenu(() => setRenaming(true))}>
              {t('files.rename')}
            </ContextMenuItem>
            <ContextMenuSeparator />
            <ContextMenuItem
              variant="destructive"
              onClick={() => {
                props.onReplaceCustomGroup(props.name, '')
                void renameSessionGroup(props.name, '')
              }}
            >
              {t('sidebar.ungroup_folder')}
            </ContextMenuItem>
          </ContextMenuContent>
        </ContextMenu>
      )}

      <CollapsibleContent className="min-w-0 overflow-hidden">
        <div className="ml-2.5 mt-0.5 grid min-w-0 gap-0.5 border-l border-sidebar-border pl-2">
          {props.sessions.length === 0 ? (
            <div className="px-2 py-1 text-[11.5px] text-muted-foreground">{t('sidebar.empty_group')}</div>
          ) : (
            props.sessions.map((session) => (
              <SessionNode
                key={session.id}
                session={session}
                masked={props.masked}
                sameHostMultiPort={props.multiPortHosts.has(hostKeyOf(session.host))}
              />
            ))
          )}
        </div>
      </CollapsibleContent>

      {!props.isDefault && (
        <RemarkDialog
          open={renaming}
          title={t('files.rename')}
          description={t('sidebar.name_2', { name: props.name })}
          initial={props.name}
          placeholder={t('sidebar.group_placeholder')}
          onOpenChange={setRenaming}
          onSave={(value) => {
            setRenaming(false)
            const next = value.replace(/\s+/g, ' ').trim().slice(0, 80)
            if (!next || next === props.name) return
            props.onReplaceCustomGroup(props.name, next)
            void renameSessionGroup(props.name, next)
          }}
        />
      )}
    </Collapsible>
  )
}

const PROTOCOL_ROW_ICONS: Record<SessionProtocol, ReactNode> = {
  ssh: <TerminalSquare className="size-3.5 shrink-0" />,
  telnet: <Network className="size-3.5 shrink-0" />,
  serial: <Cable className="size-3.5 shrink-0" />,
  rdp: <MonitorUp className="size-3.5 shrink-0" />,
  vnc: <ScreenShare className="size-3.5 shrink-0" />
}

/**
 * 计算连接行的主标题与右侧简短元信息，自动消解「ubuntu@IP + ubuntu」的冗余显示，
 * 并在算力云同域名多端口场景下凸显端口号。
 */
function formatSessionRow(
  session: SessionConfig,
  opts: {
    masked: boolean
    sameHostMultiPort: boolean
    hostNote: string
    viaJumpLabel: string
  }
): { primary: string; meta: string } {
  const isReverse = session.mode === 'reverse'
  const isSerial = session.protocol === 'serial'
  const isTelnet = session.protocol === 'telnet'
  const isDesktop = session.protocol === 'rdp' || session.protocol === 'vnc'

  const rawName = session.name.trim()
  const rawHost = session.host.trim()

  if (isReverse) {
    return {
      primary: maskInlineText(rawName, opts.masked),
      meta: session.listenPort ? `:${session.listenPort}` : ''
    }
  }

  if (isSerial) {
    return {
      primary: rawName || session.serialPath || 'Serial',
      meta: [session.serialPath ?? '', session.baudRate ? String(session.baudRate) : ''].filter(Boolean).join(' ')
    }
  }

  const maskedHost = maskHost(rawHost, opts.masked)
  const isAutoName =
    rawHost !== '' &&
    (rawName === rawHost ||
      rawName === `${rawHost}:${session.port}` ||
      rawName.endsWith(`@${rawHost}`) ||
      rawName.endsWith(`@${rawHost}:${session.port}`))

  let primary: string
  if (isAutoName) {
    if (opts.hostNote && !opts.sameHostMultiPort) {
      primary = maskInlineText(opts.hostNote, opts.masked)
    } else if (opts.sameHostMultiPort) {
      primary = `${maskedHost}:${session.port}`
    } else {
      primary = maskedHost
    }
  } else {
    primary = maskInlineText(rawName, opts.masked)
  }

  if (isTelnet || isDesktop) {
    const meta = isAutoName ? `:${session.port}` : `${maskedHost}:${session.port}`
    return { primary, meta }
  }

  const showPortInMeta = session.port !== 22 && !(isAutoName && opts.sameHostMultiPort)
  const account = showPortInMeta ? `${session.username}:${session.port}` : session.username
  const meta = [account, session.jumpHost ? opts.viaJumpLabel : ''].filter(Boolean).join(' · ')
  return { primary, meta }
}

function SessionNode(props: { session: SessionConfig; masked: boolean; sameHostMultiPort: boolean }) {
  const t = useT()
  const session = props.session
  const isReverse = session.mode === 'reverse'
  const isDesktop = session.protocol === 'rdp' || session.protocol === 'vnc'

  const listener = useAppStore((s) => s.listeners[session.id])
  const tabs = useAppStore((s) => s.tabs)
  const termState = useAppStore((s) => s.termState)
  const desktopState = useAppStore((s) => s.desktopState)
  const hostNote = useAppStore((s) => s.hostNotes[hostKeyOf(session.host)] ?? '')
  const activeTabId = useAppStore((s) => s.activeTabId)
  const selectedId = useAppStore((s) => s.selectedSessionId)
  const openSessionTab = useAppStore((s) => s.openSessionTab)
  const closeTab = useAppStore((s) => s.closeTab)
  const setEditing = useAppStore((s) => s.setEditing)
  const deleteSession = useAppStore((s) => s.deleteSession)
  const duplicateSessions = useAppStore((s) => s.duplicateSessions)
  const toggleListen = useAppStore((s) => s.toggleListen)
  const selectSession = useAppStore((s) => s.selectSession)
  const setSessionRemark = useAppStore((s) => s.setSessionRemark)
  const setSessionGroup = useAppStore((s) => s.setSessionGroup)
  const setNotice = useAppStore((s) => s.setNotice)

  const [editingRemark, setEditingRemark] = useState(false)
  const [editingGroup, setEditingGroup] = useState(false)
  const [confirmingDelete, setConfirmingDelete] = useState(false)

  /** 子窗口列表默认收起，避免每连一台机器就多长出一行「窗口 1」；点击窗口数胶囊即可展开。 */
  const winKey = `expand-win:${session.id}`
  const windowsExpanded = useAppStore((s) => Boolean(s.collapsedGroups[winKey]))
  const toggleGroup = useAppStore((s) => s.toggleGroup)

  const desktopTab = isDesktop ? tabs.find((tab) => tab.sessionId === session.id) : undefined
  const nested = isDesktop ? [] : tabs.filter((tab) => tab.sessionId === session.id && tab.kind !== 'local')

  const live = isReverse
    ? Boolean(listener?.listening)
    : isDesktop
      ? Boolean(desktopTab && desktopState[desktopTab.id]?.status === 'connected')
      : nested.some((tab) => termState[tab.id]?.status === 'connected')

  const remark = session.remark?.trim() || hostNote.trim()
  const { primary, meta } = formatSessionRow(session, {
    masked: props.masked,
    sameHostMultiPort: props.sameHostMultiPort,
    hostNote,
    viaJumpLabel: t('agent.via_jump_host')
  })

  const active =
    tabs.some((tab) => tab.id === activeTabId && tab.sessionId === session.id) ||
    (selectedId === session.id && nested.every((tab) => tab.id !== activeTabId))

  const icon = isReverse ? (
    <Radio className="size-3.5 shrink-0" />
  ) : (
    PROTOCOL_ROW_ICONS[session.protocol ?? 'ssh']
  )

  return (
    <div className="min-w-0">
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <div
            title={remark || undefined}
            className={cn(
              'group/row flex h-7 w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-md px-1.5 text-[12.5px] hover:bg-sidebar-accent',
              active && 'bg-sidebar-accent font-medium'
            )}
          >
            <button
              type="button"
              className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-left"
              onClick={() => {
                selectSession(session.id)
                if (!isReverse) openSessionTab(session)
                else void toggleListen(session)
              }}
            >
              <span className={cn('relative flex items-center text-muted-foreground', live && 'text-primary')}>
                {icon}
                {live && (
                  <span className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-primary ring-1 ring-sidebar" />
                )}
              </span>
              <span className="min-w-0 flex-1 truncate">{primary}</span>
              {meta && (
                <span className="max-w-24 shrink-0 truncate font-mono text-[11px] text-muted-foreground">
                  {meta}
                </span>
              )}
            </button>

            {nested.length > 0 && (
              <button
                type="button"
                title={t('sidebar.toggle_windows')}
                onClick={(e) => {
                  e.stopPropagation()
                  toggleGroup(winKey)
                }}
                className={cn(
                  'inline-flex h-4 shrink-0 items-center gap-0.5 rounded px-1 font-mono text-[10.5px] transition-colors',
                  windowsExpanded
                    ? 'bg-primary/15 text-primary'
                    : 'bg-sidebar-accent text-muted-foreground hover:text-sidebar-foreground'
                )}
              >
                <span>{nested.length}</span>
                <ChevronRight className={cn('size-2.5 transition-transform', windowsExpanded && 'rotate-90')} />
              </button>
            )}
          </div>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => void copyAgentPrompt(connectionAgentPrompt(session), setNotice)}>
            {t('sidebar.copy_as_agent_prompt')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => (isReverse ? void toggleListen(session) : openSessionTab(session))}>
            {isReverse
              ? listener?.listening
                ? t('sidebar.stop_listening')
                : t('sidebar.start_listening')
              : t('form.open')}
          </ContextMenuItem>
          {isDesktop ? (
            desktopTab && (
              <ContextMenuItem onClick={() => closeTab(desktopTab.id)}>
                {t('sidebar.close_desktop_window')}
              </ContextMenuItem>
            )
          ) : !isReverse ? (
            <ContextMenuItem onClick={() => openSessionTab(session, true)}>
              {t('sidebar.open_another_terminal')}
            </ContextMenuItem>
          ) : null}
          {nested.length > 0 && (
            <ContextMenuItem onClick={() => nested.forEach((tab) => closeTab(tab.id))}>
              {t('sidebar.close_all_windows')}
            </ContextMenuItem>
          )}
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => void duplicateSessions([session.id])}>
            {t('sidebar.duplicate_connection')}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => openAfterMenu(() => setEditingGroup(true))}>
            {t('sidebar.move_to_group')}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => openAfterMenu(() => setEditingRemark(true))}>
            {t('form.note')}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => setEditing({ action: 'edit', session })}>
            {t('form.edit')}
          </ContextMenuItem>
          <ContextMenuSeparator />
          <ContextMenuItem variant="destructive" onClick={() => openAfterMenu(() => setConfirmingDelete(true))}>
            {t('common.delete')}
          </ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      <Dialog open={confirmingDelete} onOpenChange={setConfirmingDelete}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t('common.delete')}</DialogTitle>
            <DialogDescription>{t('files.delete_name', { name: session.name })}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmingDelete(false)}>
              {t('common.cancel')}
            </Button>
            <Button
              variant="destructive"
              onClick={() => {
                setConfirmingDelete(false)
                void deleteSession(session.id)
              }}
            >
              {t('common.delete')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <RemarkDialog
        open={editingRemark}
        title={t('form.note')}
        description={t('sidebar.name', { name: session.name })}
        initial={session.remark?.trim() ?? ''}
        placeholder={t('sidebar.what_is_this_connection_for')}
        onOpenChange={setEditingRemark}
        onSave={(value) => {
          setEditingRemark(false)
          void setSessionRemark(session, value)
        }}
      />

      <RemarkDialog
        open={editingGroup}
        title={t('sidebar.move_to_group')}
        description={t('sidebar.move_to_group_hint')}
        initial={session.group ?? ''}
        placeholder={t('sidebar.group_placeholder')}
        onOpenChange={setEditingGroup}
        onSave={(value) => {
          setEditingGroup(false)
          void setSessionGroup(session, value)
        }}
      />

      {windowsExpanded && nested.length > 0 && (
        <div className="ml-3 mt-0.5 grid min-w-0 gap-0.5 border-l border-sidebar-border pl-2">
          {nested.map((tab) => (
            <TermRow key={tab.id} tab={tab} session={session} />
          ))}
        </div>
      )}
    </div>
  )
}

function LocalSection(props: { locals: Tab[] }) {
  const t = useT()
  const key = 'folder:__local__'
  const open = useAppStore((s) => !(s.collapsedGroups[key] ?? false))
  const toggleGroup = useAppStore((s) => s.toggleGroup)
  const openLocalTab = useAppStore((s) => s.openLocalTab)

  return (
    <Collapsible className="min-w-0 pt-1" open={open} onOpenChange={() => toggleGroup(key)}>
      <div className="group/folder flex h-7 min-w-0 items-center gap-1 rounded-md px-1 text-[12.5px] text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-foreground">
        <CollapsibleTrigger className="flex min-w-0 flex-1 items-center gap-1.5 text-left">
          <ChevronRight className={cn('size-3 shrink-0 transition-transform', open && 'rotate-90')} />
          <TerminalSquare className="size-3.5 shrink-0" />
          <span className="truncate font-medium">{t('sidebar.local_terminal')}</span>
          <span className="shrink-0 text-[11px] text-muted-foreground/80">{props.locals.length}</span>
        </CollapsibleTrigger>
        <button
          type="button"
          title={t('sidebar.new_local_terminal')}
          className="flex size-5 shrink-0 items-center justify-center rounded opacity-0 transition-opacity group-hover/folder:opacity-100 hover:bg-background/60"
          onClick={openLocalTab}
        >
          <Plus className="size-3" />
        </button>
      </div>
      <CollapsibleContent className="min-w-0 overflow-hidden">
        <div className="ml-2.5 mt-0.5 grid min-w-0 gap-0.5 border-l border-sidebar-border pl-2">
          {props.locals.map((tab) => (
            <TermRow key={tab.id} tab={tab} session={null} />
          ))}
        </div>
      </CollapsibleContent>
    </Collapsible>
  )
}

function TermRow(props: { tab: Tab; session: SessionConfig | null }) {
  const t = useT()
  const tab = props.tab
  const activeTabId = useAppStore((s) => s.activeTabId)
  const termState = useAppStore((s) => s.termState)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const closeTab = useAppStore((s) => s.closeTab)
  const reconnectTab = useAppStore((s) => s.reconnectTab)
  const renameTab = useAppStore((s) => s.renameTab)
  const setTabRemark = useAppStore((s) => s.setTabRemark)
  const setNotice = useAppStore((s) => s.setNotice)
  const [renaming, setRenaming] = useState(false)
  const [editingRemark, setEditingRemark] = useState(false)
  const remark = tab.remark?.trim() ?? ''
  const live = termState[tab.id]?.status === 'connected'
  const down =
    tab.kind !== 'reverse' &&
    (termState[tab.id]?.status === 'disconnected' || termState[tab.id]?.status === 'error')

  return (
    <>
      <ContextMenu>
        <ContextMenuTrigger asChild>
          <button
            type="button"
            title={remark || undefined}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex h-6 w-full min-w-0 items-center gap-1.5 overflow-hidden rounded-md px-1.5 text-left text-[12px] hover:bg-sidebar-accent',
              tab.id === activeTabId && 'bg-sidebar-accent font-medium'
            )}
          >
            <span
              className={cn(
                'size-1.5 shrink-0 rounded-full border',
                live ? 'border-primary bg-primary' : 'border-muted-foreground/50'
              )}
            />
            <span className="min-w-0 flex-1 truncate">{tab.title}</span>
            {remark && <span className="max-w-20 shrink-0 truncate text-[11px] text-muted-foreground">{remark}</span>}
          </button>
        </ContextMenuTrigger>
        <ContextMenuContent>
          <ContextMenuItem onClick={() => void copyAgentPrompt(termAgentPrompt(tab, props.session), setNotice)}>
            {t('sidebar.copy_as_agent_prompt')}
          </ContextMenuItem>
          <ContextMenuItem onClick={() => openAfterMenu(() => setRenaming(true))}>{t('files.rename')}</ContextMenuItem>
          <ContextMenuItem onClick={() => openAfterMenu(() => setEditingRemark(true))}>{t('form.note')}</ContextMenuItem>
          {down ? <ContextMenuItem onClick={() => reconnectTab(tab.id)}>{t('sidebar.reconnect')}</ContextMenuItem> : null}
          <ContextMenuSeparator />
          <ContextMenuItem onClick={() => closeTab(tab.id)}>{t('editor.close')}</ContextMenuItem>
        </ContextMenuContent>
      </ContextMenu>

      <RemarkDialog
        open={renaming}
        title={t('tabbar.rename')}
        description={t('sidebar.name_2', { name: tab.title })}
        initial={tab.title}
        placeholder={t('sidebar.window_name')}
        onOpenChange={setRenaming}
        onSave={(value) => {
          setRenaming(false)
          renameTab(tab.id, value)
        }}
      />
      <RemarkDialog
        open={editingRemark}
        title={t('form.note')}
        description={t('sidebar.name', { name: tab.title })}
        initial={remark}
        placeholder={t('sidebar.what_is_this_window_doing')}
        onOpenChange={setEditingRemark}
        onSave={(value) => {
          setEditingRemark(false)
          setTabRemark(tab.id, value)
        }}
      />
    </>
  )
}

/** 第 3 个抽屉页：MCP 运行状态、一键复制接入指引与实时调用审计流。 */
function AgentPane() {
  const t = useT()
  const mcp = useAppStore((s) => s.mcp)
  const runtime = useAppStore((s) => s.mcpRuntime)
  const setSettingsOpen = useAppStore((s) => s.setSettingsOpen)
  const setNotice = useAppStore((s) => s.setNotice)

  const [audit, setAudit] = useState<McpAuditEntry[]>([])
  const [copied, setCopied] = useState(false)
  const [loading, setLoading] = useState(false)

  const loadAudit = useCallback(() => {
    setLoading(true)
    void window.api.mcp
      .audit()
      .then((rows) => setAudit(rows.slice(0, 30)))
      .catch(() => setAudit([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    loadAudit()
  }, [loadAudit, runtime.clients])

  const copyGuide = async () => {
    try {
      const text = await window.api.mcp.guide()
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setNotice(t('common.copy_failed'))
    }
  }

  const port = runtime.port || mcp?.port || 3927

  return (
    <div className="space-y-3 px-2.5 py-1 text-xs">
      <div className="rounded-md border bg-background/60 p-2.5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-medium">
            <span
              className={cn(
                'size-2 rounded-full',
                runtime.running ? 'bg-primary' : 'bg-muted-foreground/40'
              )}
            />
            <span>
              {runtime.running
                ? t('status.mcp_listening')
                : mcp?.enabled
                  ? t('status.mcp_not_running')
                  : t('status.mcp_disabled')}
            </span>
          </div>
          <span className="font-mono text-[11px] text-muted-foreground">
            {MCP_HOST}:{port}
          </span>
        </div>

        {runtime.running && (
          <div className="text-[11.5px] text-muted-foreground">
            {t('sidebar.mcp_active_clients', { count: runtime.clients })}
          </div>
        )}
        {runtime.error && <div className="text-[11.5px] text-destructive">{runtime.error}</div>}

        <div className="flex items-center gap-1.5 pt-0.5">
          <Button variant="default" size="xs" className="flex-1" onClick={() => void copyGuide()}>
            {copied ? <Check /> : <Copy />}
            {copied ? t('settings.copied') : t('settings.copy_guide')}
          </Button>
          <Button variant="outline" size="xs" onClick={() => setSettingsOpen(true)}>
            {t('sidebar.configure')}
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <span className="font-medium text-muted-foreground">{t('settings.audit_title')}</span>
          <Button
            variant="ghost"
            size="icon-xs"
            title={t('files.refresh')}
            onClick={loadAudit}
            disabled={loading}
          >
            <RefreshCw className={cn('size-3', loading && 'animate-spin')} />
          </Button>
        </div>

        {audit.length === 0 ? (
          <div className="py-4 text-center text-muted-foreground">{t('settings.audit_empty')}</div>
        ) : (
          <div className="space-y-1">
            {audit.map((entry, idx) => (
              <div
                key={`${entry.at}-${idx}`}
                className="rounded-md border border-sidebar-border bg-background/40 px-2 py-1.5 space-y-0.5"
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="truncate font-mono text-[11.5px] font-medium">
                    <span className={cn('mr-1', entry.ok ? 'text-primary' : 'text-destructive')}>
                      {entry.ok ? '●' : '✕'}
                    </span>
                    {entry.tool}
                  </span>
                  <span className="shrink-0 font-mono text-[10.5px] text-muted-foreground">
                    {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
                {entry.detail && (
                  <div className="truncate text-[11px] text-muted-foreground" title={entry.detail}>
                    {entry.detail}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
