import i18n from 'i18next'
import { initReactI18next, useTranslation } from 'react-i18next'
import { resolveUiLocale } from '../../shared/types'
import { readCachedAppearance } from './theme/applyAppearance'
import en from '../../shared/locales/en.json'
import zh from '../../shared/locales/zh.json'

const initialLocale = resolveUiLocale(
  readCachedAppearance().language,
  typeof navigator !== 'undefined' ? navigator.language : 'en'
)

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, zh: { translation: zh } },
    lng: initialLocale,
    fallbackLng: 'en',
    supportedLngs: ['zh', 'en'],
    keySeparator: false,
    nsSeparator: false,
    interpolation: { escapeValue: false },
    returnNull: false,
    debug: false
  })
  if (typeof document !== 'undefined') {
    document.documentElement.lang = initialLocale === 'zh' ? 'zh-CN' : 'en'
  }
}

export type Translate = (text: string, params?: Record<string, string | number>) => string

/** 组件里用它拿翻译：按当前语言查表，查不到回退 key。 */
export function useT(): Translate {
  const { t } = useTranslation()
  return (text, params) => t(text, { ...(params ?? {}), defaultValue: text }) as string
}

export function syncLanguage(locale: 'zh' | 'en'): void {
  if (i18n.language !== locale) void i18n.changeLanguage(locale)
  if (typeof document !== 'undefined') {
    document.documentElement.lang = locale === 'zh' ? 'zh-CN' : 'en'
  }
}

export default i18n
