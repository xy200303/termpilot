import { useEffect, useState } from 'react'
import { Blocks, Check, Copy, Info, Palette, RefreshCw, ScrollText, Server, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { cn } from '@/lib/utils'
import {
  MCP_DEFAULT_PORT,
  MCP_HOST,
  type AppTheme,
  type McpAuditEntry,
  type McpSettingsInput,
  type ScrollbackLines,
  type TerminalThemeId,
  type UpdateCheck
} from '../../../shared/types'
import { useAppStore } from '../stores/useAppStore'
import { useT } from '../i18n'
import { terminalPalette, terminalPalettes } from '../theme/terminalThemes'

type Pane = 'appearance' | 'mcp' | 'agents' | 'audit' | 'about'

const panes: { id: Pane; label: string; icon: typeof Server }[] = [
  { id: 'appearance', label: 'settings.pane_appearance', icon: Palette },
  { id: 'mcp', label: 'settings.pane_mcp', icon: Server },
  { id: 'agents', label: 'settings.pane_agents', icon: Blocks },
  { id: 'audit', label: 'settings.pane_audit', icon: ScrollText },
  { id: 'about', label: 'settings.pane_about', icon: Info }
]

const appThemes: { id: AppTheme; label: string }[] = [
  { id: 'light', label: 'theme.light' },
  { id: 'dark', label: 'theme.dark' },
  { id: 'system', label: 'theme.system' }
]

const empty = (): McpSettingsInput => ({
  enabled: false,
  port: MCP_DEFAULT_PORT,
  token: '',
  confirmDangerous: true
})

/** 设置：左侧栏目，右侧是当前项。Agent 接入生成指引，由 Agent 自己执行。 */
export function SettingsDialog() {
  const t = useT()
  const open = useAppStore((s) => s.settingsOpen)
  const setOpen = useAppStore((s) => s.setSettingsOpen)
  const mcp = useAppStore((s) => s.mcp)
  const appearance = useAppStore((s) => s.appearance)
  const setAppearance = useAppStore((s) => s.setAppearance)
  const loadMcp = useAppStore((s) => s.loadMcp)
  const saveMcp = useAppStore((s) => s.saveMcp)
  const runtime = useAppStore((s) => s.mcpRuntime)

  const [pane, setPane] = useState<Pane>('mcp')
  const [form, setForm] = useState<McpSettingsInput>(empty)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState<'endpoint' | 'token' | 'guide' | null>(null)
  const [showToken, setShowToken] = useState(false)
  const [audit, setAudit] = useState<McpAuditEntry[]>([])
  const [guide, setGuide] = useState('')
  const [themeError, setThemeError] = useState('')
  const [version, setVersion] = useState('')
  const [update, setUpdate] = useState<UpdateCheck | null>(null)
  const [checking, setChecking] = useState(false)
  const [updateError, setUpdateError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setCopied(null)
    setShowToken(false)
    setGuide('')
    setThemeError('')
    setPane('mcp')
    void loadMcp().catch((e) => setError(e instanceof Error ? e.message : String(e)))
    void window.api.mcp.audit().then(setAudit).catch(() => setAudit([]))
    void window.api.mcp.guide().then(setGuide).catch(() => setGuide(''))
    void window.api.app.version().then(setVersion).catch(() => setVersion(''))
  }, [open, loadMcp])

  useEffect(() => {
    if (!open || !mcp) return
    setForm({
      enabled: mcp.enabled,
      port: mcp.port,
      token: mcp.token,
      confirmDangerous: mcp.confirmDangerous
    })
  }, [open, mcp])

  const endpoint = `http://${MCP_HOST}:${form.port || 0}/mcp`

  const copy = async (kind: 'endpoint' | 'token' | 'guide', text: string) => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(kind)
      window.setTimeout(() => setCopied((cur) => (cur === kind ? null : cur)), 1500)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('common.copy_failed'))
    }
  }

  const regenerate = () => {
    const bytes = new Uint8Array(24)
    crypto.getRandomValues(bytes)
    const token = btoa(String.fromCharCode(...bytes))
      .replaceAll('+', '-')
      .replaceAll('/', '_')
      .replace(/=+$/, '')
    setForm((f) => ({ ...f, token }))
  }

  const persist = async (): Promise<boolean> => {
    if (!Number.isInteger(form.port) || form.port < 1 || form.port > 65535) {
      setError(t('settings.port_range'))
      return false
    }
    if (form.token.trim().length < 16) {
      setError(t('settings.token_min'))
      return false
    }
    try {
      await saveMcp(form)
      setError('')
      return true
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
      return false
    }
  }

  const changeAppearance = async (patch: Parameters<typeof setAppearance>[0]) => {
    setThemeError('')
    try {
      await setAppearance(patch)
    } catch (e) {
      setThemeError(e instanceof Error ? e.message : String(e))
    }
  }

  const checkUpdate = async () => {
    setChecking(true)
    setUpdateError('')
    try {
      setUpdate(await window.api.app.checkUpdate())
    } catch (e) {
      setUpdate(null)
      setUpdateError(e instanceof Error ? e.message : t('settings.update_check_failed'))
    } finally {
      setChecking(false)
    }
  }

  const openRelease = async (url: string) => {
    try {
      await window.api.app.openRelease(url)
    } catch (e) {
      setUpdateError(e instanceof Error ? e.message : t('settings.open_release_failed'))
    }
  }

  const copyGuide = async () => {
    setError('')
    try {
      const text = await window.api.mcp.guide(form)
      setGuide(text)
      await copy('guide', text)
    } catch (e) {
      setError(e instanceof Error ? e.message : t('settings.guide_failed'))
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent
        showCloseButton={false}
        className="flex h-[min(640px,85vh)] w-[min(880px,calc(100%-2rem))] max-w-none flex-col gap-0 overflow-hidden p-0 sm:max-w-none"
      >
        <DialogTitle className="sr-only">{t('settings.title')}</DialogTitle>
        <div className="flex min-h-0 flex-1">
          <nav className="flex w-44 shrink-0 flex-col gap-1 border-r bg-muted/40 p-3">
            <div className="px-2 py-1.5 text-sm font-medium">{t('settings.title')}</div>
            {panes.map((item) => (
              <button
                key={item.id}
                type="button"
                className={cn(
                  'flex items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm',
                  pane === item.id ? 'bg-background font-medium shadow-sm' : 'hover:bg-background/70'
                )}
                onClick={() => {
                  setPane(item.id)
                  setError('')
                  setThemeError('')
                }}
              >
                <item.icon className="size-4 shrink-0" />
                {t(item.label)}
              </button>
            ))}
          </nav>

          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex justify-end px-3 pt-3">
              <DialogClose asChild>
                <Button variant="ghost" size="icon-sm" title={t('common.close')}>
                  <X />
                </Button>
              </DialogClose>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-5">
            {pane === 'appearance' && (
              <section className="grid gap-4">
                <div>
                  <h2 className="text-base font-medium">{t('settings.appearance')}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('settings.app_and_terminal_themes_are_independent_changes_')}
                  </p>
                </div>
                <Card>
                  <Row title={t('settings.app_theme')} detail={t('settings.sidebar_settings_and_file_editor')}>
                    <Select
                      value={appearance.app}
                      onValueChange={(value) => void changeAppearance({ app: value as AppTheme })}
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {appThemes.map((item) => (
                          <SelectItem key={item.id} value={item.id}>
                            {t(item.label)}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Row>
                </Card>
                <Card>
                  <div className="grid gap-3 px-4 py-3">
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-sm">{t('settings.terminal_theme')}</div>
                        <div className="text-xs text-muted-foreground">{t('settings.only_affects_terminals_independent_of_the_app_th')}</div>
                      </div>
                      <Select
                        value={appearance.terminal}
                        onValueChange={(value) => void changeAppearance({ terminal: value as TerminalThemeId })}
                      >
                        <SelectTrigger className="w-44">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {terminalPalettes.map((item) => (
                            <SelectItem key={item.id} value={item.id}>
                              {t(item.label)}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <TerminalPreview id={appearance.terminal} />
                  </div>
                </Card>
                <Card>
                  <Row title={t('settings.language')} detail={t('settings.follow_the_system_or_choose_one')}>
                    <Select
                      value={appearance.language}
                      onValueChange={(value) => void changeAppearance({ language: value as 'auto' | 'zh' | 'en' })}
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="auto">{t('settings.follow_system')}</SelectItem>
                        <SelectItem value="zh">{t('settings.language_zh')}</SelectItem>
                        <SelectItem value="en">English</SelectItem>
                      </SelectContent>
                    </Select>
                  </Row>
                </Card>
                <Card>
                  <Row title={t('settings.scrollback')} detail={t('settings.scrollback_detail')}>
                    <Select
                      value={String(appearance.scrollback)}
                      onValueChange={(value) =>
                        void changeAppearance({ scrollback: Number(value) as ScrollbackLines })
                      }
                    >
                      <SelectTrigger className="w-36">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {([1000, 10000, 50000] as ScrollbackLines[]).map((lines) => (
                          <SelectItem key={lines} value={String(lines)}>
                            {t('settings.scrollback_lines', { lines: lines.toLocaleString() })}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Row>
                </Card>
                {themeError && <p className="text-xs text-destructive">{themeError}</p>}
              </section>
            )}

            {pane === 'mcp' && (
              <section className="grid gap-4">
                <div>
                  <h2 className="text-base font-medium">{t('settings.mcp_title')}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('settings.mcp_only_local', { host: MCP_HOST })}
                    {runtime.running
                      ? t('settings.mcp_listening', { host: MCP_HOST, port: runtime.port, clients: runtime.clients > 0 ? t('settings.mcp_clients', { count: runtime.clients }) : '' })
                      : runtime.error
                        ? ` ${runtime.error}`
                         : t('settings.mcp_not_listening')}
                  </p>
                </div>

                <Card>
                  <Row
                    title={
                      <span className="inline-flex items-center gap-2">
                        {t('settings.compose')}
                        <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-normal text-muted-foreground">
                          {t('settings.experimental')}
                        </span>
                      </span>
                    }
                    detail={t('settings.compose_detail')}
                  >
                    <Switch
                      checked={appearance.experimentalScreenshot}
                      onCheckedChange={(experimentalScreenshot) =>
                        void changeAppearance({ experimentalScreenshot })
                      }
                    />
                  </Row>
                </Card>
                {themeError && <p className="text-xs text-destructive">{themeError}</p>}

                <Card>
                  <Row
                    title={t('settings.enabled')}
                    detail={t('settings.enabled_detail', { host: MCP_HOST })}
                  >
                    <Switch
                      checked={form.enabled}
                      onCheckedChange={(enabled) => setForm((f) => ({ ...f, enabled }))}
                    />
                  </Row>
                  <Row title={t('settings.confirm_dangerous')} detail={t('settings.confirm_dangerous_detail')}>
                    <Switch
                      checked={form.confirmDangerous}
                      onCheckedChange={(confirmDangerous) => setForm((f) => ({ ...f, confirmDangerous }))}
                    />
                  </Row>
                </Card>

                <Card>
                  <div className="grid gap-3 px-4 py-3">
                    <div className="grid grid-cols-[1fr_6rem] gap-2">
                      <Field label={t('settings.listen_address')}>
                        <Input value={MCP_HOST} readOnly />
                      </Field>
                      <Field label={t('settings.port')}>
                        <Input
                          type="number"
                          value={form.port}
                          onChange={(e) => setForm((f) => ({ ...f, port: Number(e.target.value) || 0 }))}
                        />
                      </Field>
                    </div>
                    <Field label={t('settings.endpoint')}>
                      <div className="flex gap-2">
                        <Input className="min-w-0 flex-1" value={endpoint} readOnly />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          title={t('settings.copy_endpoint')}
                          onClick={() => copy('endpoint', endpoint)}
                        >
                          {copied === 'endpoint' ? <Check /> : <Copy />}
                        </Button>
                      </div>
                    </Field>
                    <Field label={t('settings.bearer_token')}>
                      <div className="flex gap-2">
                        <Input
                          className="min-w-0 flex-1"
                          type={showToken ? 'text' : 'password'}
                          value={form.token}
                          onChange={(e) => setForm((f) => ({ ...f, token: e.target.value }))}
                        />
                        <Button type="button" variant="outline" size="sm" onClick={() => setShowToken((v) => !v)}>
                          {showToken ? t('settings.hide') : t('settings.show')}
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          title={t('settings.copy_token')}
                          onClick={() => copy('token', form.token)}
                        >
                          {copied === 'token' ? <Check /> : <Copy />}
                        </Button>
                        <Button type="button" variant="outline" size="icon" title={t('settings.regenerate')} onClick={regenerate}>
                          <RefreshCw />
                        </Button>
                      </div>
                    </Field>
                  </div>
                </Card>

                {error && <p className="text-xs text-destructive">{error}</p>}
                <div className="flex justify-end">
                  <Button onClick={() => void persist()}>{t('common.save')}</Button>
                </div>
              </section>
            )}

            {pane === 'agents' && (
              <section className="grid gap-3">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-medium">{t('settings.agents_title')}</h2>
                  <Button size="sm" onClick={() => void copyGuide()}>
                    {copied === 'guide' ? t('settings.copied') : t('settings.copy_guide')}
                  </Button>
                </div>
                <Card>
                  <pre className="max-h-[440px] select-all overflow-auto whitespace-pre-wrap bg-muted p-3 font-mono text-[11px] leading-5 text-muted-foreground">
                    {guide || t('settings.guide_loading')}
                  </pre>
                </Card>
                {error && <p className="text-xs text-destructive">{error}</p>}
              </section>
            )}

            {pane === 'about' && (
              <section className="grid gap-4">
                <div>
                  <h2 className="text-base font-medium">{t('settings.about_title')}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {t('settings.about_detail')}
                  </p>
                </div>
                <Card>
                  <Row title={t('settings.version')} detail={t('settings.version_detail')}>
                    <span className="text-sm tabular-nums">{version ? `v${version}` : '…'}</span>
                  </Row>
                  <Row title={t('settings.check_updates')} detail={updateDetail(t, update, updateError)}>
                    <div className="flex items-center gap-2">
                      {update?.newer && update.url && (
                        <Button type="button" size="sm" variant="outline" onClick={() => void openRelease(update.url!)}>
                          {t('settings.download_release')}
                        </Button>
                      )}
                      <Button type="button" size="sm" disabled={checking} onClick={() => void checkUpdate()}>
                        {checking ? t('settings.checking') : t('settings.check_updates')}
                      </Button>
                    </div>
                  </Row>
                </Card>
              </section>
            )}

            {pane === 'audit' && (
              <section className="grid gap-4">
                <div>
                  <h2 className="text-base font-medium">{t('settings.audit_title')}</h2>
                  <p className="mt-1 text-xs text-muted-foreground">{t('settings.audit_detail')}</p>
                </div>
                <div className="max-h-[28rem] overflow-auto rounded-xl border bg-muted/40 p-3 font-mono text-[11px] leading-relaxed">
                  {audit.length === 0 && <p className="text-muted-foreground">{t('settings.audit_empty')}</p>}
                  {audit.map((row, index) => (
                    <p key={`${row.at}-${index}`} className={row.ok ? '' : 'text-destructive'}>
                      {new Date(row.at).toLocaleString()} {row.ok ? t('settings.success') : t('settings.failed')} {row.tool}
                      {row.detail ? ` ${row.detail}` : ''}
                    </p>
                  ))}
                </div>
              </section>
            )}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function TerminalPreview(props: { id: TerminalThemeId }) {
  const palette = terminalPalette(props.id)
  const theme = palette.theme
  const swatches = [theme.red, theme.green, theme.yellow, theme.blue, theme.magenta, theme.cyan]
  return (
    <div
      className="overflow-hidden rounded-lg font-mono text-xs"
      style={{ background: theme.background, color: theme.foreground }}
    >
      <div className="flex gap-1.5 px-3 pt-3">
        {swatches.map((color) => (
          <span key={color} className="size-3 rounded-full" style={{ background: color }} />
        ))}
      </div>
      <p className="px-3 py-3">
        <span style={{ color: theme.green }}>user@host</span>
        <span style={{ color: theme.blue }}> ~ </span>
        <span>$ </span>
        <span style={{ color: theme.yellow }}>ls</span>
      </p>
    </div>
  )
}

function updateDetail(t: (key: string, params?: Record<string, string | number>) => string, update: UpdateCheck | null, error: string): string {
  if (error) return error
  if (!update) return t('settings.update_idle')
  if (!update.latest) return t('settings.update_none')
  if (update.newer) return t('settings.update_newer', { version: update.latest })
  return t('settings.update_current')
}

function Card(props: { children: React.ReactNode }) {
  return <div className="divide-y overflow-hidden rounded-xl border">{props.children}</div>
}

function Row(props: { title: React.ReactNode; detail: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 px-4 py-3">
      <div className="min-w-0">
        <div className="text-sm">{props.title}</div>
        <div className="truncate text-xs text-muted-foreground" title={props.detail}>
          {props.detail}
        </div>
      </div>
      <div className="shrink-0">{props.children}</div>
    </div>
  )
}

function Field(props: { label: string; children: React.ReactNode }) {
  return (
    <Label className="grid gap-1 text-xs text-muted-foreground">
      {props.label}
      {props.children}
    </Label>
  )
}
