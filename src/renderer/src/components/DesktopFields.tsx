import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import type { DesktopOptions, SessionInput } from '../../../shared/types'
import type { DesktopProtocol } from '../../../shared/protocol'
import { Field } from './SessionForm'
import { useT } from '../i18n'

export function DesktopFields(props: {
  protocol: DesktopProtocol
  form: SessionInput
  hasSecret?: boolean
  set: <K extends keyof SessionInput>(key: K, value: SessionInput[K]) => void
}) {
  const t = useT()
  const { form, protocol, set } = props
  const options = form.desktopOptions ?? {}
  const setOptions = (patch: Partial<DesktopOptions>) =>
    set('desktopOptions', { ...options, ...patch })

  return (
    <>
      <div className="grid grid-cols-[1fr_6rem] gap-2">
        <Field label={t('desktop.host')}>
          <Input value={form.host} placeholder={t('desktop.ip_or_hostname')} onChange={(e) => set('host', e.target.value)} />
        </Field>
        <Field label={t('desktop.port')}>
          <Input
            type="number"
            value={form.port}
            onChange={(e) => set('port', Number(e.target.value) || form.port)}
          />
        </Field>
      </div>
      {protocol === 'rdp' ? (
        <div className={options.nativeClient ? '' : 'grid grid-cols-2 gap-2'}>
          <Field label={t('desktop.username')}>
            <Input
              value={form.username}
              placeholder={options.nativeClient ? t('desktop.account_name_freerdp_asks_for_the_password') : ''}
              onChange={(e) => set('username', e.target.value)}
            />
          </Field>
          {!options.nativeClient && (
            <Field label={t('form.password')}>
              <Input
                type="password"
                value={form.secret ?? ''}
                placeholder={props.hasSecret ? t('form.leave_empty_to_keep_current') : t('desktop.leave_empty_if_there_is_no_password')}
                onChange={(e) => set('secret', e.target.value)}
              />
            </Field>
          )}
        </div>
      ) : (
        <Field label={t('desktop.vnc_password')}>
          <Input
            type="password"
            value={form.secret ?? ''}
            placeholder={props.hasSecret ? t('form.leave_empty_to_keep_current') : t('desktop.leave_empty_if_there_is_no_password')}
            onChange={(e) => set('secret', e.target.value)}
          />
        </Field>
      )}
      <div className="grid grid-cols-2 gap-2">
        <Field label={t('desktop.desktop_width_optional')}>
          <Input
            type="number"
            value={options.width ?? ''}
            placeholder={t('desktop.follow_window')}
            onChange={(e) => setOptions({ width: Number(e.target.value) || undefined })}
          />
        </Field>
        <Field label={t('desktop.desktop_height_optional')}>
          <Input
            type="number"
            value={options.height ?? ''}
            placeholder={t('desktop.follow_window')}
            onChange={(e) => setOptions({ height: Number(e.target.value) || undefined })}
          />
        </Field>
      </div>
      <Field label={t('desktop.performance_mode')}>
        <Select
          value={options.performance ?? 'balanced'}
          onValueChange={(value) => setOptions({ performance: value as DesktopOptions['performance'] })}
        >
          <SelectTrigger className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="auto">{t('perf.auto')}</SelectItem>
            <SelectItem value="quality">{t('desktop.quality')}</SelectItem>
            <SelectItem value="balanced">{t('desktop.balanced')}</SelectItem>
            <SelectItem value="speed">{t('desktop.speed')}</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <Label className="flex items-center justify-between gap-2 text-xs font-normal text-foreground">
        <span>{t('desktop.share_text_clipboard_with_this_machine')}</span>
        <Switch
          checked={options.clipboard !== false}
          onCheckedChange={(checked) => setOptions({ clipboard: checked })}
        />
      </Label>
      {protocol === 'vnc' && (
        <Label className="flex items-center justify-between gap-2 text-xs font-normal text-foreground">
          <span>{t('desktop.view_only_do_not_send_mouse_or_keyboard')}</span>
          <Switch
            checked={options.viewOnly === true}
            onCheckedChange={(checked) => setOptions({ viewOnly: checked })}
          />
        </Label>
      )}
      {protocol === 'rdp' && (
        <Label className="flex items-center justify-between gap-2 text-xs font-normal text-foreground">
          <span>{t('desktop.use_the_freerdp_native_window_embedded_ironrdp_b')}</span>
          <Switch
            checked={options.nativeClient === true}
            onCheckedChange={(checked) => setOptions({ nativeClient: checked })}
          />
        </Label>
      )}
    </>
  )
}
