import type { CSSProperties } from 'react'
import { Fragment, useEffect, useRef, useState } from 'react'
import {
  Camera,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  GalleryVertical,
  Gauge,
  Keyboard,
  Monitor,
  MonitorUp,
  Plus,
  ScreenShare,
  TerminalSquare,
  Type,
  X
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuSeparator,
  ContextMenuTrigger
} from '@/components/ui/context-menu'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import { copyAgentPrompt, termAgentPrompt, windowLabel } from '../agentPrompt'
import { openAfterMenu, RemarkDialog } from './RemarkDialog'
import { maskInlineText, useAppStore } from '../stores/useAppStore'
import type { CaptureDone } from '../terminal/captureView'
import { CaptureDialog } from './CaptureDialog'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { isDesktopProtocol } from '../../../shared/protocol'
import { useT } from '../i18n'

const drag = { WebkitAppRegion: 'drag' } as CSSProperties
const noDrag = { WebkitAppRegion: 'no-drag' } as CSSProperties

/**
 * 一体化标题标签栏（40px）：
 * 合并原先空白的顶部拖动条与标签栏，左侧紧凑排列标签与「+ / ▾」新建入口，
 * 中间留白用于拖动窗口，右侧放置截图与沉浸全屏按钮，Windows 下自动避让右上角系统按钮。
 */
export function TabBar() {
  const tr = useT()
  const win32 = window.api.platform === 'win32'
  const tabs = useAppStore((s) => s.tabs)
  const sessions = useAppStore((s) => s.sessions)
  const activeTabId = useAppStore((s) => s.activeTabId)
  const setActiveTab = useAppStore((s) => s.setActiveTab)
  const closeTab = useAppStore((s) => s.closeTab)
  const closeOtherTabs = useAppStore((s) => s.closeOtherTabs)
  const closeAllTabs = useAppStore((s) => s.closeAllTabs)
  const reconnectTab = useAppStore((s) => s.reconnectTab)
  const openLocalTab = useAppStore((s) => s.openLocalTab)
  const openSessionTab = useAppStore((s) => s.openSessionTab)
  const setEditing = useAppStore((s) => s.setEditing)
  const termState = useAppStore((s) => s.termState)
  const desktopState = useAppStore((s) => s.desktopState)
  const maskHosts = useAppStore((s) => s.maskHosts)
  const renameTab = useAppStore((s) => s.renameTab)
  const setTabRemark = useAppStore((s) => s.setTabRemark)
  const setNotice = useAppStore((s) => s.setNotice)
  const activeTab = tabs.find((tab) => tab.id === activeTabId)
  const isDesktop = activeTab?.kind === 'rdp' || activeTab?.kind === 'vnc'
  const desktopPerformance = useAppStore((s) => s.desktopPerformance)
  const toggleDesktopPerformance = useAppStore((s) => s.toggleDesktopPerformance)
  const desktopIme = useAppStore((s) => s.desktopIme)
  const setDesktopIme = useAppStore((s) => s.setDesktopIme)

  const [sayOpen, setSayOpen] = useState(false)
  const [sayText, setSayText] = useState('')
  const [sayBusy, setSayBusy] = useState(false)
  const [shot, setShot] = useState<CaptureDone | null>(null)
  const [shotError, setShotError] = useState<string | null>(null)
  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [remarkingId, setRemarkingId] = useState<string | null>(null)
  const stripRef = useRef<HTMLDivElement>(null)
  const [overflowing, setOverflowing] = useState(false)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  const updateArrows = () => {
    const el = stripRef.current
    if (!el) return
    setOverflowing(el.scrollWidth > el.clientWidth + 1)
    setCanLeft(el.scrollLeft > 1)
    setCanRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }

  useEffect(() => {
    updateArrows()
    const el = stripRef.current
    if (!el) return
    const observer = new ResizeObserver(updateArrows)
    observer.observe(el)
    return () => observer.disconnect()
  }, [tabs.length])

  useEffect(() => {
    stripRef.current
      ?.querySelector('[data-active="true"]')
      ?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [activeTabId])

  const scrollStrip = (dir: -1 | 1) => {
    stripRef.current?.scrollBy({ left: dir * 240, behavior: 'smooth' })
  }

  const sendSay = async (pasteKeys: string) => {
    if (!activeTab) return
    setSayBusy(true)
    try {
      if (activeTab.kind === 'vnc') {
        await (await import('../desktop/vncAgent')).sendTextToVnc(activeTab.id, sayText, pasteKeys)
      } else {
        await (await import('../desktop/rdpAgent')).sendTextToRdp(activeTab.id, sayText, pasteKeys)
      }
      setSayOpen(false)
      setSayText('')
      setNotice(pasteKeys === 'ctrl-shift-v' ? tr('tabbar.pasted_as_terminal_input') : tr('tabbar.pasted_to_desktop'))
    } catch (error) {
      setNotice(error instanceof Error ? error.message : String(error))
    } finally {
      setSayBusy(false)
    }
  }

  const shoot = (mode: 'viewport' | 'scrollback') => {
    if (!activeTabId) return
    const termId = activeTabId
    setShotError(null)
    setNotice(tr('tabbar.capturing'))
    void (async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve))
      try {
        let done: CaptureDone
        if (isDesktop) {
          const result = await window.api.desktop.agent.run(termId, { action: 'screenshot' })
          const split = result.lastIndexOf('\n')
          const file = result.slice(split + 1).trim()
          if (split < 0 || !file) throw new Error(tr('tabbar.screenshot_returned_no_image'))
          done = { note: result.slice(0, split), paths: [file] }
        } else {
          const { captureTerminalView } = await import('../terminal/captureView')
          done = await captureTerminalView({ termId, mode })
        }
        setNotice(null)
        setShot(done)
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        setNotice(message)
        setShotError(message)
      }
    })()
  }

  const forwardSessions = sessions.filter((s) => (s.mode ?? 'forward') === 'forward')

  return (
    <>
      <div
        className={cn(
          'flex h-10 shrink-0 items-center gap-1 border-b bg-sidebar/40 px-2 select-none',
          win32 && 'pr-[138px]'
        )}
        style={drag}
      >
        {overflowing && (
          <Button
            variant="ghost"
            size="icon-xs"
            style={noDrag}
            aria-label="Scroll tabs left"
            disabled={!canLeft}
            onClick={() => scrollStrip(-1)}
          >
            <ChevronLeft />
          </Button>
        )}

        <div
          ref={stripRef}
          style={noDrag}
          onScroll={updateArrows}
          onWheel={(e) => {
            const el = stripRef.current
            if (!el) return
            el.scrollLeft += e.deltaY + e.deltaX
          }}
          className="flex min-w-0 shrink items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {tabs.map((t, i) => {
            const active = t.id === activeTabId
            const session = sessions.find((item) => item.id === t.sessionId) ?? null
            const tabDesktop = isDesktopProtocol(t.kind)
            const st = tabDesktop ? desktopState[t.id]?.status : termState[t.id]?.status
            const canReconnect =
              t.kind !== 'reverse' && (st === 'disconnected' || st === 'error')
            const label = maskInlineText(windowLabel(t.title, session?.name), maskHosts)

            return (
              <Fragment key={t.id}>
                {i > 0 && (
                  <div
                    className={cn(
                      'h-3.5 w-px shrink-0 bg-border',
                      (active || tabs[i - 1].id === activeTabId) && 'opacity-0'
                    )}
                  />
                )}
                <ContextMenu>
                  <ContextMenuTrigger asChild>
                    <div
                      data-active={active || undefined}
                      onAuxClick={(e) => {
                        if (e.button === 1) {
                          e.preventDefault()
                          closeTab(t.id)
                        }
                      }}
                      className={cn(
                        'group/tab flex h-7 max-w-48 min-w-0 shrink-0 items-center gap-1 rounded-md border px-2 text-xs transition-colors',
                        active
                          ? 'border-border bg-background font-medium text-foreground shadow-2xs'
                          : 'border-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-foreground'
                      )}
                    >
                      <button
                        type="button"
                        title={t.remark?.trim() || label}
                        onClick={() => setActiveTab(t.id)}
                        onDoubleClick={(event) => {
                          event.preventDefault()
                          setRenamingId(t.id)
                        }}
                        className="flex min-w-0 flex-1 items-center gap-1.5 overflow-hidden text-left"
                      >
                        <span className="relative flex shrink-0 items-center">
                          {t.kind === 'rdp' ? (
                            <MonitorUp className="size-3.5" />
                          ) : t.kind === 'vnc' ? (
                            <ScreenShare className="size-3.5" />
                          ) : (
                            <TerminalSquare className="size-3.5" />
                          )}
                          {st === 'error' && (
                            <span className="absolute -right-0.5 -bottom-0.5 size-1.5 rounded-full bg-destructive" />
                          )}
                          {st === 'connecting' && (
                            <span className="absolute -right-0.5 -bottom-0.5 size-1.5 animate-pulse rounded-full bg-muted-foreground" />
                          )}
                        </span>
                        <span className="min-w-0 truncate">{label}</span>
                      </button>
                      <button
                        type="button"
                        aria-label={tr('editor.close')}
                        title={tr('editor.close')}
                        className="flex size-4 shrink-0 items-center justify-center rounded-sm opacity-60 hover:bg-foreground/10 hover:opacity-100"
                        onClick={(e) => {
                          e.stopPropagation()
                          closeTab(t.id)
                        }}
                      >
                        <X className="size-3" />
                      </button>
                    </div>
                  </ContextMenuTrigger>
                  <ContextMenuContent>
                    <ContextMenuItem
                      onClick={() => void copyAgentPrompt(termAgentPrompt(t, session), setNotice)}
                    >
                      {tr('tabbar.copy_agent_prompt')}
                    </ContextMenuItem>
                    <ContextMenuItem onClick={() => openAfterMenu(() => setRenamingId(t.id))}>
                      {tr('files.rename')}
                    </ContextMenuItem>
                    <ContextMenuItem onClick={() => openAfterMenu(() => setRemarkingId(t.id))}>
                      {tr('form.note')}
                    </ContextMenuItem>
                    {canReconnect && (
                      <ContextMenuItem onClick={() => reconnectTab(t.id)}>
                        {tr('sidebar.reconnect')}
                      </ContextMenuItem>
                    )}
                    <ContextMenuSeparator />
                    <ContextMenuItem onClick={() => closeTab(t.id)}>{tr('editor.close')}</ContextMenuItem>
                    {tabs.length > 1 && (
                      <ContextMenuItem onClick={() => closeOtherTabs(t.id)}>
                        {tr('tabbar.close_other_tabs')}
                      </ContextMenuItem>
                    )}
                    {tabs.length > 1 && (
                      <ContextMenuItem onClick={closeAllTabs}>
                        {tr('tabbar.close_all_tabs')}
                      </ContextMenuItem>
                    )}
                  </ContextMenuContent>
                </ContextMenu>
              </Fragment>
            )
          })}
        </div>

        {overflowing && (
          <Button
            variant="ghost"
            size="icon-xs"
            style={noDrag}
            aria-label="Scroll tabs right"
            disabled={!canRight}
            onClick={() => scrollStrip(1)}
          >
            <ChevronRight />
          </Button>
        )}

        {/* 紧挨最后一个标签的「+ 本机终端 / ▾ 快速打开连接」组合 */}
        <div className="flex shrink-0 items-center" style={noDrag}>
          <Button
            variant="ghost"
            size="icon-xs"
            title={tr('sidebar.new_local_terminal')}
            aria-label={tr('sidebar.new_local_terminal')}
            className="rounded-r-none text-muted-foreground hover:text-foreground"
            onClick={openLocalTab}
          >
            <Plus />
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon-xs"
                title={tr('tabbar.quick_open')}
                aria-label={tr('tabbar.quick_open')}
                className="w-4 rounded-l-none px-0 text-muted-foreground hover:text-foreground"
              >
                <ChevronDown className="size-3" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-80 w-56 overflow-y-auto">
              <DropdownMenuItem onClick={openLocalTab}>
                <TerminalSquare />
                {tr('sidebar.new_local_terminal')}
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setEditing({ action: 'create', mode: 'forward', protocol: 'ssh' })}>
                <Monitor />
                {tr('sidebar.new_ssh')}
              </DropdownMenuItem>
              {forwardSessions.length > 0 && <DropdownMenuSeparator />}
              {forwardSessions.slice(0, 20).map((item) => (
                <DropdownMenuItem key={item.id} onClick={() => openSessionTab(item)}>
                  {item.protocol === 'rdp' ? (
                    <MonitorUp />
                  ) : item.protocol === 'vnc' ? (
                    <ScreenShare />
                  ) : (
                    <TerminalSquare />
                  )}
                  <span className="truncate">{maskInlineText(item.name, maskHosts)}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {/* 中部可拖拽留白区 */}
        <div className="h-full min-w-6 flex-1" />

        {/* 右侧工具区 */}
        <div className="flex shrink-0 items-center gap-0.5" style={noDrag}>
          {isDesktop && (
            <Button
              variant={desktopPerformance ? 'secondary' : 'ghost'}
              size="icon-xs"
              aria-label={tr('tabbar.show_desktop_performance_overlay')}
              title={
                desktopPerformance
                  ? tr('tabbar.hide_desktop_performance_overlay')
                  : tr('tabbar.show_desktop_performance_overlay')
              }
              onClick={toggleDesktopPerformance}
            >
              <Gauge />
            </Button>
          )}
          {activeTab?.kind === 'vnc' && (
            <Button
              variant={desktopIme[activeTab.id] ? 'secondary' : 'ghost'}
              size="icon-xs"
              aria-label={tr('tabbar.chinese_keyboard_type_with_local_ime')}
              title={
                desktopIme[activeTab.id]
                  ? tr('tabbar.exit_chinese_keyboard_mode')
                  : tr('tabbar.chinese_keyboard_type_with_local_ime')
              }
              onClick={() => setDesktopIme(activeTab.id, !desktopIme[activeTab.id])}
            >
              <Keyboard />
            </Button>
          )}
          {isDesktop && (
            <Button
              variant="ghost"
              size="icon-xs"
              aria-label={tr('tabbar.send_text_via_remote_clipboard')}
              title={tr('tabbar.send_text_via_remote_clipboard')}
              onClick={() => setSayOpen(true)}
            >
              <Type />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={tr('tabbar.capture_current_screen')}
            title={tr('tabbar.capture_current_screen')}
            disabled={!activeTabId}
            onClick={() => shoot('viewport')}
          >
            <Camera />
          </Button>
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label={tr('tabbar.capture_scrollback')}
            title={isDesktop ? tr('tabbar.desktop_tabs_have_no_scrollback') : tr('tabbar.capture_scrollback')}
            disabled={!activeTabId || isDesktop}
            onClick={() => shoot('scrollback')}
          >
            <GalleryVertical />
          </Button>
        </div>
      </div>

      <RemarkDialog
        open={renamingId !== null}
        title={tr('files.rename')}
        description={tr('tabbar.rename_hint', { name: tabs.find((tab) => tab.id === renamingId)?.title ?? '' })}
        initial={tabs.find((tab) => tab.id === renamingId)?.title ?? ''}
        placeholder={tr('sidebar.window_name')}
        onOpenChange={(open) => !open && setRenamingId(null)}
        onSave={(value) => {
          if (renamingId) renameTab(renamingId, value)
          setRenamingId(null)
        }}
      />
      <RemarkDialog
        open={remarkingId !== null}
        title={tr('form.note')}
        description={tr('tabbar.remark_hint', { name: tabs.find((tab) => tab.id === remarkingId)?.title ?? '' })}
        initial={tabs.find((tab) => tab.id === remarkingId)?.remark ?? ''}
        placeholder={tr('sidebar.what_is_this_window_doing')}
        onOpenChange={(open) => !open && setRemarkingId(null)}
        onSave={(value) => {
          if (remarkingId) setTabRemark(remarkingId, value)
          setRemarkingId(null)
        }}
      />
      <Dialog open={sayOpen} onOpenChange={(open) => !open && setSayOpen(false)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{tr('tabbar.send_text')}</DialogTitle>
            <DialogDescription>
              {tr('tabbar.type_locally_then_the_whole_text_is_written_to_t')}
            </DialogDescription>
          </DialogHeader>
          <textarea
            autoFocus
            value={sayText}
            onChange={(event) => setSayText(event.target.value)}
            placeholder={tr('tabbar.text_to_send')}
            className="h-24 w-full resize-none rounded-md border bg-transparent px-2 py-1.5 text-sm outline-none focus-visible:ring-1"
          />
          <div className="flex justify-end gap-2">
            <Button
              variant="outline"
              disabled={sayBusy || !sayText || !activeTab}
              onClick={() => void sendSay('ctrl-shift-v')}
            >
              {tr('tabbar.paste_to_terminal')}
            </Button>
            <Button disabled={sayBusy || !sayText || !activeTab} onClick={() => void sendSay('ctrl-v')}>
              {tr('tabbar.paste')}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <CaptureDialog
        shot={shot}
        error={shotError}
        onClose={() => {
          setShot(null)
          setShotError(null)
        }}
      />
    </>
  )
}
