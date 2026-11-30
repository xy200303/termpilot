import { useState } from 'react'
import { TerminalSquare, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { readBuffer } from '../editor/editorBuffers'
import { useT } from '../i18n'
import { useAppStore, type EditorTab } from '../stores/useAppStore'
import { FileIcon } from './FileIcon'

function unsaved(tab: EditorTab): boolean {
  if (tab.dirty) return true
  const buffer = readBuffer(tab.key)
  return !!buffer?.loaded && buffer.text !== buffer.saved
}

/** 连接标签下面的文件标签。点 × 或中键关闭；没保存会先确认；左侧可一键切回终端。 */
export function EditorTabBar(props: { tabs: EditorTab[]; activeKey: string | null }) {
  const t = useT()
  const closeEditorTab = useAppStore((s) => s.closeEditorTab)
  const activateEditorTab = useAppStore((s) => s.activateEditorTab)
  const pinEditorTab = useAppStore((s) => s.pinEditorTab)
  const setNotice = useAppStore((s) => s.setNotice)
  const [pending, setPending] = useState<EditorTab | null>(null)
  const [saving, setSaving] = useState(false)

  const close = (tab: EditorTab) => {
    if (unsaved(tab)) {
      setPending(tab)
      return
    }
    closeEditorTab(tab.key)
  }

  const discard = () => {
    if (!pending) return
    closeEditorTab(pending.key)
    setPending(null)
  }

  const saveAndClose = async () => {
    if (!pending) return
    const buffer = readBuffer(pending.key)
    if (!buffer?.loaded) {
      discard()
      return
    }
    setSaving(true)
    try {
      await window.api.sftp.write(pending.sessionId, pending.path, buffer.text)
      closeEditorTab(pending.key)
      setPending(null)
    } catch (e) {
      const message =
        e instanceof Error
          ? e.message.replace(/^Error invoking remote method '[^']+':\s*(?:Error:\s*)?/, '')
          : String(e)
      setNotice(message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      <div
        onWheel={(e) => {
          e.currentTarget.scrollLeft += e.deltaY + e.deltaX
        }}
        className="flex h-8 shrink-0 items-center gap-1 overflow-x-auto border-b bg-muted/40 px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        <button
          type="button"
          onClick={() => activateEditorTab(null)}
          className={cn(
            'flex h-6 shrink-0 items-center gap-1 rounded-sm px-2 text-xs transition-colors',
            props.activeKey === null
              ? 'bg-background font-medium text-foreground shadow-2xs'
              : 'text-muted-foreground hover:bg-background/70 hover:text-foreground'
          )}
        >
          <TerminalSquare className="size-3.5" />
          <span>{t('editor.back_to_terminal')}</span>
        </button>

        <div className="mx-0.5 h-3.5 w-px shrink-0 bg-border" />

        {props.tabs.map((tab) => {
          const active = tab.key === props.activeKey
          return (
            <div
              key={tab.key}
              title={tab.path}
              onAuxClick={(e) => {
                if (e.button === 1) {
                  e.preventDefault()
                  close(tab)
                }
              }}
              className={cn(
                'flex h-6 max-w-52 min-w-0 shrink-0 items-center gap-1 rounded-sm pl-2 pr-1 text-[12.5px] transition-colors',
                active ? 'bg-background font-medium text-foreground shadow-2xs' : 'text-muted-foreground hover:bg-background/70'
              )}
            >
              <button
                type="button"
                className="flex min-w-0 flex-1 items-center gap-1.5"
                onClick={() => activateEditorTab(tab.key)}
                onDoubleClick={() => pinEditorTab(tab.key)}
              >
                <FileIcon name={tab.name} kind="file" />
                <span className={cn('truncate', tab.preview && 'italic')}>{tab.name}</span>
                {tab.dirty && <span className="size-1.5 shrink-0 rounded-full bg-primary" />}
              </button>
              <button
                type="button"
                aria-label={t('editor.close')}
                title={t('editor.close')}
                className="flex size-4 shrink-0 items-center justify-center rounded-sm opacity-60 hover:bg-foreground/10 hover:opacity-100"
                onClick={() => close(tab)}
                onMouseDown={(e) => e.stopPropagation()}
              >
                <X className="size-3" />
              </button>
            </div>
          )
        })}
      </div>
      <Dialog open={pending !== null} onOpenChange={(open) => !open && !saving && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('editor.file_not_saved')}</DialogTitle>
            <DialogDescription>
              {t('editor.name_has_unsaved_changes_closing_will_lose_them', { name: pending?.name ?? '' })}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" disabled={saving} onClick={() => setPending(null)}>
              {t('editor.cancel')}
            </Button>
            <Button variant="destructive" disabled={saving} onClick={discard}>
              {t('editor.don_t_save')}
            </Button>
            <Button disabled={saving} onClick={() => void saveAndClose()}>
              {t('editor.save')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}
