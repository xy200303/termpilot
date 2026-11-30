import { Monitor, Plus, TerminalSquare } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useAppStore } from '../stores/useAppStore'
import { useT } from '../i18n'

/** 无标签页时的空状态：保留产品口号与高频快捷入口 */
export function EmptyState() {
  const t = useT()
  const openLocalTab = useAppStore((s) => s.openLocalTab)
  const setEditing = useAppStore((s) => s.setEditing)

  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center select-none">
      <div className="flex size-12 items-center justify-center rounded-xl border bg-muted/40 text-muted-foreground">
        <TerminalSquare className="size-6" strokeWidth={1.5} />
      </div>
      <div className="space-y-1">
        <p className="text-sm font-medium text-foreground">{t('empty.slogan')}</p>
        <p className="text-xs text-muted-foreground">{t('empty.open_a_local_terminal_an_ssh_connection_or_start')}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2">
        <Button
          size="sm"
          onClick={() => setEditing({ action: 'create', mode: 'forward', protocol: 'ssh' })}
        >
          <Plus />
          {t('sidebar.new_ssh')}
        </Button>
        <Button variant="outline" size="sm" onClick={openLocalTab}>
          <Monitor />
          {t('sidebar.new_local_terminal')}
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 pt-1 text-[11.5px] text-muted-foreground">
        <span>
          <kbd className="rounded border bg-muted/60 px-1.5 py-0.5 font-mono text-[10.5px]">Ctrl+B</kbd>{' '}
          {t('empty.toggle_panel')}
        </span>
      </div>
    </div>
  )
}
