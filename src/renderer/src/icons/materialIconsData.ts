import type { IconTheme } from './materialIcons'

/* 图标清单按需加载；&no-inline 阻止 Vite 将 1200+ 个 SVG 内联成 1.17 MB 的 JS 字符串，
   改为仅在画面真正渲染对应后缀文件时由浏览器按需解码单个静态 SVG。 */
const iconUrls = import.meta.glob('../../../../node_modules/material-icon-theme/icons/*.svg', {
  eager: true,
  query: '?url&no-inline',
  import: 'default'
}) as Record<string, string>

export async function loadIconData(): Promise<{ theme: IconTheme; urls: Map<string, string> }> {
  const mod = await import('material-icon-theme/dist/material-icons.json')
  const theme = (mod.default ?? (mod as unknown)) as IconTheme
  const urls = new Map<string, string>()
  for (const [path, url] of Object.entries(iconUrls)) {
    urls.set(path.slice(path.lastIndexOf('/') + 1), url)
  }
  return { theme, urls }
}
