import { Terminal, type IBufferCell, type ITheme } from '@xterm/xterm'
import { FitAddon } from '@xterm/addon-fit'
import { WebglAddon } from '@xterm/addon-webgl'
import '@xterm/xterm/css/xterm.css'
import { terminalPalette } from '../theme/terminalThemes'

/** 每次落库只存尾部这么多行，够下次启动画回来，也不至于每次全量重扫。 */
const SAVE_LINES = 2000
/** 落库间隔。终端输出不停时也不必每 2 秒写一次库。 */
const SAVE_INTERVAL_MS = 10_000
/** 同时存在的 WebGL 终端上限。超出时把最久没用的终端降回 Canvas，避免显存和 GPU 上下文无限增长。 */
const MAX_WEBGL_TERMINALS = 8

/**
 * 进程级 xterm 单例池（关键设计，见 docs/技术方案.md §4.2）：
 *
 * 每个终端（= 标签页）对应全应用唯一的 Terminal 实例，挂在游离的 host div 上。
 * 视图挂载时只做 re-parent（appendChild），卸载时 detach 而不销毁 ——
 * 这样切换标签、折叠面板后 scrollback 缓冲不丢失，TUI 程序无需重绘。
 *
 * 渲染器：WebGL 为默认（GPU 加速），context loss 时自动重建；失败回退 Canvas。
 */

interface PoolEntry {
  term: Terminal
  fit: FitAddon
  host: HTMLDivElement
}

export interface TermLook {
  cols: number
  rows: number
  fontFamily: string
  fontSize: number
  lineHeight: number
  theme: ITheme
  background: string
}

class TerminalPool {
  private entries = new Map<string, PoolEntry>()
  /** 存盘定时器的清理。终端销毁时停掉。 */
  private savers = new Map<string, () => void>()
  private palette: ITheme = terminalPalette('light').theme
  /** termId → WebGL 附加组件，Map 的插入顺序当作 LRU */
  private webgl = new Map<string, WebglAddon>()
  /** 上下文丢失后最多重建一次，避免坏驱动上反复失败 */
  private webglRetries = new Map<string, number>()
  /** 每个终端保留的历史行数，跟随外观设置 */
  private scrollback = 10000
  /** 锁定的逻辑列宽（由 term_update/term_pty 设置），fit 时保持列数不被窗口压窄 */
  private lockedCols = new Map<string, number>()
  /** 全局只注册一次主进程数据监听，避免多终端下每个分片跨桥分发 N 次 */
  private dataSubscribed = false

  private ensureDataSubscription(): void {
    if (this.dataSubscribed) return
    this.dataSubscribed = true
    window.api.term.onData((id, data) => {
      this.entries.get(id)?.term.write(data)
    })
  }

  setScrollback(lines: number): void {
    this.scrollback = lines
    for (const entry of this.entries.values()) entry.term.options.scrollback = lines
  }

  /** 换终端配色。已经打开的终端一起改，后面新建的也用这一套。 */
  setTheme(theme: ITheme): void {
    this.palette = theme
    for (const entry of this.entries.values()) this.paint(entry)
  }

  ensure(termId: string): PoolEntry {
    const existing = this.entries.get(termId)
    if (existing) return existing

    const term = new Terminal({
      fontFamily: 'Consolas, "Cascadia Mono", "Microsoft YaHei", monospace',
      fontSize: 14,
      lineHeight: 1.2,
      cursorBlink: true,
      cursorStyle: 'block',
      scrollback: this.scrollback,
      allowProposedApi: true,
      theme: this.palette
    })

    const fit = new FitAddon()
    term.loadAddon(fit)

    const host = document.createElement('div')
    host.style.width = '100%'
    host.style.height = '100%'
    // clip 不是滚动容器，IME 组字触发的 scrollIntoView 不会把这个容器推开
    host.style.overflow = 'clip'
    // 终端内部按 Ctrl+B（如 tmux 前缀、vim 翻页）不向上冒泡触发侧边栏收纳快捷键
    host.addEventListener('keydown', (event) => {
      if (event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey && event.key.toLowerCase() === 'b') {
        event.stopPropagation()
      }
    })
    term.open(host)
    host.style.background = this.palette.background ?? ''
    bindClipboardKeys(term)

    this.ensureDataSubscription()

    // 键盘/粘贴输入 → 主进程
    term.onData((d) => window.api.term.input(termId, d))
    // xterm 尺寸变化（fit 之后）→ 同步远端 PTY 窗口
    term.onResize(({ cols, rows }) => window.api.term.resize(termId, cols, rows))

    void this.restore(term, termId)

    const entry: PoolEntry = { term, fit, host }
    this.entries.set(termId, entry)
    this.applyWebgl(termId, term)
    return entry
  }

  /**
   * 上次退出时已经画好的行按行写回，再让主进程推这次的新输出。
   * 之后定时把当前缓冲里的行交给主进程存盘，退出时就能再画回来。
   */
  private restore(term: Terminal, termId: string): Promise<void> {
    const run = async () => {
      const snap = await window.api.term.history(termId)
      if (snap.text) {
        await new Promise<void>((resolve) => {
          term.write(`\x1b[0m${snap.text}`, () => resolve())
        })
      }
    }
    return run().finally(() => {
      window.api.term.bindView(termId)
      /* 只存尾部，内容没变就不写：原来每 2 秒重扫整个缓冲，空闲时也有 CPU 抖动和磁盘写 */
      let lastSaved = ''
      const save = () => {
        const text = this.snapshot(termId, SAVE_LINES)
        if (!text || text === lastSaved) return
        lastSaved = text
        window.api.term.saveScrollback(termId, text)
      }
      save()
      const timer = setInterval(save, SAVE_INTERVAL_MS)
      window.addEventListener('beforeunload', save)
      this.savers.set(termId, () => {
        clearInterval(timer)
        window.removeEventListener('beforeunload', save)
      })
    })
  }

  /** 当前缓冲里的行，带颜色。行与行之间是换行，不再含回车和光标移动。 */
  private snapshot(termId: string, limit = SAVE_LINES): string {
    const term = this.entries.get(termId)?.term
    if (!term) return ''
    return ansiLines(term, limit)
  }

  /** 挂载到指定容器（re-parent），并做一次同步 fit + 下一帧 refit 强制重绘 */
  attach(termId: string, el: HTMLElement): void {
    const e = this.ensure(termId)
    this.touchWebgl(termId)
    if (e.host.parentElement !== el) el.appendChild(e.host)
    bindClipboardKeys(e.term)
    this.fit(termId)
    requestAnimationFrame(() => {
      if (e.host.parentElement === el) {
        this.fit(termId)
        e.term.focus()
      }
    })
  }

  detach(termId: string): void {
    const e = this.entries.get(termId)
    if (e?.host.parentElement) e.host.parentElement.removeChild(e.host)
  }

  fit(termId: string): void {
    const e = this.entries.get(termId)
    if (!e || !e.host.parentElement) return
    try {
      const locked = this.lockedCols.get(termId)
      if (locked) {
        const proposed = e.fit.proposeDimensions()
        const rows = Math.max(4, proposed?.rows ?? e.term.rows)
        if (e.term.cols !== locked || e.term.rows !== rows) e.term.resize(locked, rows)
        return
      }
      e.fit.fit()
    } catch {
      /* 容器不可见（0 尺寸）时 fit 会抛错，忽略 */
    }
  }

  /** 锁定逻辑列宽（40–300）；传 0 解锁并恢复随窗口自适应。 */
  setLockedCols(termId: string, cols: number): void {
    const e = this.entries.get(termId)
    if (cols <= 0) {
      this.lockedCols.delete(termId)
      if (e) {
        e.host.style.overflow = 'clip'
        this.fit(termId)
      }
      return
    }
    const clamped = Math.max(40, Math.min(300, Math.round(cols)))
    this.lockedCols.set(termId, clamped)
    if (!e) return
    e.host.style.overflowX = 'auto'
    e.host.style.overflowY = 'clip'
    const proposed = e.host.parentElement ? e.fit.proposeDimensions() : undefined
    const rows = Math.max(4, proposed?.rows ?? e.term.rows)
    e.term.resize(clamped, rows)
  }

  /** 为单次截图临时调整列宽，返回恢复函数。 */
  applyTempCols(termId: string, cols: number): (() => void) | null {
    const e = this.entries.get(termId)
    if (!e) return null
    const clamped = Math.max(40, Math.min(300, Math.round(cols)))
    const prevLocked = this.lockedCols.get(termId)
    const prevCols = e.term.cols
    const prevRows = e.term.rows
    if (prevCols === clamped) return null
    e.term.resize(clamped, prevRows)
    return () => {
      const cur = this.entries.get(termId)
      if (!cur) return
      if (prevLocked) {
        this.lockedCols.set(termId, prevLocked)
        cur.term.resize(prevLocked, cur.term.rows)
      } else {
        this.lockedCols.delete(termId)
        if (cur.host.parentElement) this.fit(termId)
        else cur.term.resize(prevCols, cur.term.rows)
      }
    }
  }

  /** 向终端写入文本（用于打印连接错误等本地提示） */
  write(termId: string, text: string): void {
    this.entries.get(termId)?.term.write(text)
  }

  /**
   * 字符网格的位置。截图用这块，不把滚动条和外面的留白拍进去，
   * 这样每一行在图片里的高度是稳定的。
   */
  screenRect(termId: string): { x: number; y: number; width: number; height: number } | null {
    const host = this.entries.get(termId)?.host
    const screen = host?.querySelector('.xterm-screen')
    if (screen instanceof HTMLElement && screen.isConnected) return boxOf(screen)
    return this.clientRect(termId)
  }

  /** 终端视图在页面上的位置。没挂到画面上时返回 null */
  clientRect(termId: string): { x: number; y: number; width: number; height: number } | null {
    const host = this.entries.get(termId)?.host
    if (!host?.isConnected) return null
    return boxOf(host)
  }

  /** 新建一块终端重画某一段时，沿用这一份字体和颜色。 */
  look(termId: string): TermLook | null {
    const term = this.entries.get(termId)?.term
    if (!term) return null
    const theme = term.options.theme ?? this.palette
    return {
      cols: term.cols,
      rows: term.rows,
      fontFamily: term.options.fontFamily || 'Consolas, "Cascadia Mono", "Microsoft YaHei", monospace',
      fontSize: term.options.fontSize ?? 14,
      lineHeight: term.options.lineHeight ?? 1.2,
      theme,
      background: theme.background ?? this.palette.background ?? '#000000'
    }
  }

  /**
   * 把缓冲里的一段行变成 ANSI。行号含首不含尾。
   * 每一行缓冲对应重画后的一行，不重新折行。
   */
  rangeAnsi(termId: string, start: number, end: number): string | null {
    const term = this.entries.get(termId)?.term
    if (!term || end <= start) return null
    return ansiSlice(term, start, end)
  }

  /** 按缓冲格子用 WebGL 贴出这一段的 PNG。行号含首不含尾。 */
  async composeRange(
    termId: string,
    start: number,
    end: number,
    cellWidth: number,
    cellHeight: number
  ): Promise<Uint8Array | null> {
    const term = this.entries.get(termId)?.term
    if (!term || end <= start || cellWidth < 1 || cellHeight < 1) return null
    const theme = term.options.theme ?? this.palette
    const { composeTerminalRange } = await import('./composeGl')
    return await composeTerminalRange(term, start, end, {
      cellWidth,
      cellHeight,
      fontFamily: term.options.fontFamily || 'Consolas, "Cascadia Mono", "Microsoft YaHei", monospace',
      fontSize: term.options.fontSize ?? 14,
      theme
    })
  }

  pageInfo(termId: string): { viewportY: number; length: number; rows: number } | null {
    const term = this.entries.get(termId)?.term
    if (!term) return null
    return {
      viewportY: term.buffer.active.viewportY,
      length: term.buffer.active.length,
      rows: term.rows
    }
  }

  scrollTo(termId: string, line: number): void {
    this.entries.get(termId)?.term.scrollToLine(line)
  }

  /**
   * 当前选区。startLine 含、endLine 不含，和截图的行号一致。
   * xterm 内部行号是 0 起始的缓冲行。
   */
  selectionRange(termId: string): { text: string; startLine: number; endLine: number } | null {
    const term = this.entries.get(termId)?.term
    if (!term?.hasSelection()) return null
    const pos = term.getSelectionPosition()
    if (!pos) return null
    const backward = pos.start.y > pos.end.y || (pos.start.y === pos.end.y && pos.start.x > pos.end.x)
    const from = backward ? pos.end : pos.start
    const to = backward ? pos.start : pos.end
    let endLine = to.y
    if (to.x === 0 && endLine > from.y) endLine -= 1
    return { text: term.getSelection(), startLine: from.y, endLine: endLine + 1 }
  }

  /** 当前程序是否把方向键切到了应用光标模式。没有这个终端时当普通模式。 */
  applicationCursor(termId: string): boolean {
    return this.entries.get(termId)?.term.modes.applicationCursorKeysMode ?? false
  }

  paste(termId: string, text: string): void {
    const term = this.entries.get(termId)?.term
    if (!term || !text) return
    term.paste(text)
    term.focus()
  }

  /** 读出缓冲里的行。start 含、end 不含。没传范围时返回当前画面。 */
  bufferLines(
    termId: string,
    start?: number,
    end?: number
  ): { length: number; viewportY: number; rows: number; lines: { n: number; text: string }[] } | null {
    const term = this.entries.get(termId)?.term
    if (!term) return null
    const buffer = term.buffer.active
    const length = buffer.length
    const rows = Math.max(1, term.rows)
    const from = clampLine(start ?? buffer.viewportY, length)
    const to = clampLine(end ?? from + rows, length)
    const lines: { n: number; text: string }[] = []
    const last = Math.min(length, from + 200, Math.max(from, to))
    for (let n = from; n < last; n++) {
      lines.push({ n, text: buffer.getLine(n)?.translateToString(true) ?? '' })
    }
    return { length, viewportY: buffer.viewportY, rows, lines }
  }

  dispose(termId: string): void {
    const e = this.entries.get(termId)
    if (!e) return
    this.savers.get(termId)?.()
    this.savers.delete(termId)
    this.lockedCols.delete(termId)
    this.releaseWebgl(termId)
    this.webglRetries.delete(termId)
    e.term.dispose()
    this.entries.delete(termId)
  }

  private paint(entry: PoolEntry): void {
    entry.term.options.theme = this.palette
    entry.host.style.background = this.palette.background ?? ''
    entry.term.refresh(0, Math.max(0, entry.term.rows - 1))
  }

  /** 申请 WebGL；超过上限时先释放最久没用的那个，失败就退回 Canvas。 */
  private applyWebgl(termId: string, term: Terminal): void {
    if (this.webgl.has(termId)) {
      this.touchWebgl(termId)
      return
    }
    while (this.webgl.size >= MAX_WEBGL_TERMINALS) {
      const oldest = this.webgl.keys().next().value
      if (!oldest) break
      this.releaseWebgl(oldest)
    }
    try {
      const addon = new WebglAddon()
      addon.onContextLoss(() => {
        // GPU 驱动崩溃 / 休眠恢复：退回 Canvas，最多重建一次
        addon.dispose()
        this.webgl.delete(termId)
        const used = this.webglRetries.get(termId) ?? 0
        if (used >= 1) return
        this.webglRetries.set(termId, used + 1)
        setTimeout(() => {
          const entry = this.entries.get(termId)
          if (entry) this.applyWebgl(termId, entry.term)
        }, 1000)
      })
      term.loadAddon(addon)
      this.webgl.set(termId, addon)
    } catch {
      // WebGL 不可用时 xterm 自动回退 Canvas 渲染器
    }
  }

  private touchWebgl(termId: string): void {
    const addon = this.webgl.get(termId)
    if (!addon) return
    this.webgl.delete(termId)
    this.webgl.set(termId, addon)
  }

  private releaseWebgl(termId: string): void {
    const addon = this.webgl.get(termId)
    if (!addon) return
    this.webgl.delete(termId)
    try {
      addon.dispose()
    } catch {
      /* 已经释放过就忽略 */
    }
  }
}

/** Ctrl/Cmd+C 有选区就复制，否则仍是中断。Ctrl/Cmd+V 只粘贴，不把控制字符发给远端。 */
function bindClipboardKeys(term: Terminal): void {
  term.attachCustomKeyEventHandler((event) => {
    if (event.type !== 'keydown' || event.altKey) return true
    const key = event.key.toLowerCase()
    const mac = window.api.platform === 'darwin'
    const mod = mac ? event.metaKey : event.ctrlKey
    const copy = (mod && !event.shiftKey && key === 'c') || (event.ctrlKey && event.shiftKey && !event.metaKey && key === 'c')
    const paste =
      (mod && !event.shiftKey && key === 'v') || (event.ctrlKey && event.shiftKey && !event.metaKey && key === 'v')
    const insertCopy = event.ctrlKey && !event.shiftKey && !event.metaKey && event.key === 'Insert'
    const insertPaste = event.shiftKey && !event.ctrlKey && !event.metaKey && event.key === 'Insert'

    if ((copy || insertCopy) && (event.shiftKey || event.key === 'Insert' || term.hasSelection())) {
      event.preventDefault()
      const text = term.getSelection()
      if (text) void navigator.clipboard.writeText(text)
      return false
    }
    if (paste || insertPaste) {
      event.preventDefault()
      void navigator.clipboard.readText().then((text) => {
        if (text) term.paste(text)
      })
      return false
    }
    return true
  })
}

function ansiSlice(term: Terminal, start: number, end: number): string {
  const buffer = term.buffer.active
  const cols = Math.max(2, term.cols)
  const cell = buffer.getNullCell()
  const parts: string[] = ['\x1b[?25l']
  let style = ''
  const last = Math.min(end, buffer.length)
  for (let y = Math.max(0, start); y < last; y++) {
    const line = buffer.getLine(y)
    if (line) {
      for (let x = 0; x < cols; x++) {
        const current = line.getCell(x, cell)
        if (!current || current.getWidth() === 0) continue
        const next = sgr(current)
        if (next !== style) {
          parts.push('\x1b[0m', next)
          style = next
        }
        parts.push(current.getChars() || ' ')
      }
    }
    if (style) {
      parts.push('\x1b[0m')
      style = ''
    }
    if (y + 1 < last) parts.push('\r\n')
  }
  const cursorLine = buffer.baseY + buffer.cursorY
  if (cursorLine >= start && cursorLine < last) {
    parts.push(`\x1b[?25h\x1b[${cursorLine - start + 1};${buffer.cursorX + 1}H`)
  }
  return parts.join('')
}

/** 整段缓冲按行转成 ANSI。行尾空白去掉，不藏光标，不含定位序列。 */
function ansiLines(term: Terminal, limit = 2000): string {
  const buffer = term.buffer.active
  const cols = Math.max(2, term.cols)
  const cell = buffer.getNullCell()
  const parts: string[] = []
  const start = Math.max(0, buffer.length - Math.max(1, limit))
  let style = ''
  for (let y = start; y < buffer.length; y++) {
    const line = buffer.getLine(y)
    const row: string[] = []
    if (line) {
      for (let x = 0; x < cols; x++) {
        const current = line.getCell(x, cell)
        if (!current || current.getWidth() === 0) continue
        const next = sgr(current)
        if (next !== style) {
          row.push('\x1b[0m', next)
          style = next
        }
        row.push(current.getChars() || ' ')
      }
    }
    let text = row.join('')
    text = text.replace(/(\x1b\[[0-9;]*m)*[ ]+$/, '')
    parts.push(text)
  }
  while (parts.length > 0 && parts[parts.length - 1] === '') parts.pop()
  if (style) parts.push('\x1b[0m')
  return parts.length ? `${parts.join('\r\n')}\r\n` : ''
}

function sgr(cell: IBufferCell): string {
  if (cell.isAttributeDefault()) return ''
  const parts: string[] = []
  if (cell.isBold()) parts.push('1')
  if (cell.isDim()) parts.push('2')
  if (cell.isItalic()) parts.push('3')
  if (cell.isUnderline()) parts.push('4')
  if (cell.isBlink()) parts.push('5')
  if (cell.isInverse()) parts.push('7')
  if (cell.isInvisible()) parts.push('8')
  if (cell.isStrikethrough()) parts.push('9')
  if (cell.isOverline()) parts.push('53')
  if (cell.isFgRGB()) parts.push(rgbSgr(cell.getFgColor(), true))
  else if (cell.isFgPalette()) parts.push(paletteSgr(cell.getFgColor(), true))
  if (cell.isBgRGB()) parts.push(rgbSgr(cell.getBgColor(), false))
  else if (cell.isBgPalette()) parts.push(paletteSgr(cell.getBgColor(), false))
  return parts.length ? `\x1b[${parts.join(';')}m` : ''
}

function rgbSgr(color: number, fg: boolean): string {
  const red = (color >> 16) & 255
  const green = (color >> 8) & 255
  const blue = color & 255
  return `${fg ? 38 : 48};2;${red};${green};${blue}`
}

function paletteSgr(color: number, fg: boolean): string {
  if (color < 8) return String((fg ? 30 : 40) + color)
  if (color < 16) return String((fg ? 90 : 100) + (color - 8))
  return `${fg ? 38 : 48};5;${color}`
}

function clampLine(line: number, length: number): number {
  if (!Number.isFinite(line)) return 0
  return Math.max(0, Math.min(length, Math.floor(line)))
}

function boxOf(el: HTMLElement): { x: number; y: number; width: number; height: number } | null {
  const rect = el.getBoundingClientRect()
  const box = {
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    width: Math.round(rect.width),
    height: Math.round(rect.height)
  }
  if (box.width < 2 || box.height < 2) return null
  return box
}

export const terminalPool = new TerminalPool()
