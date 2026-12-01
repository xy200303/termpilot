import type { CaptureRect, CaptureRun } from '../../../shared/types'
import i18n from '../i18n'

const tr = (key: string, params?: Record<string, string | number>): string =>
  String(i18n.t(key, { ...(params ?? {}), defaultValue: key }))
import { useAppStore } from '../stores/useAppStore'
import { terminalPool, type TermLook } from './TerminalPool'

const MAX_PAGES = 20
const MAX_STITCH_HEIGHT = 16000
/** 留在主进程 60 秒超时之内，并且给下一次截图留出时间。 */
const CAPTURE_BUDGET_MS = 25_000

export interface CaptureDone {
  paths: string[]
  note?: string
}

interface PageShot {
  png: Uint8Array
  /** 这一屏顶部已经出现在上一张里的行数 */
  skipRows: number
  /** 这一屏里新出现、要接进长图的行数 */
  keepRows: number
  rows: number
}

/**
 * 截终端画面。设置里的「合成算法」打开时，当前画面、滚动缓冲、选中范围和助手调用都按缓冲拼图。
 * 关闭时，当前这一屏用 capturePage。更长的范围滚到那一行再逐屏拍。
 */
export async function captureTerminalView(opts: {
  termId: string
  mode: 'viewport' | 'scrollback'
  /** 缓冲行号，含首不含尾 */
  startLine?: number
  endLine?: number
  /** 只保存裁到这个行范围的图 */
  cropOnly?: boolean
  /** 显式覆盖设置里的「合成截图」开关；不传则严格遵循设置。 */
  compose?: boolean
  /** 截图时使用的逻辑列宽（仅当显式传入时临时调整，截完恢复）。 */
  cols?: number
}): Promise<CaptureDone> {
  const state = useAppStore.getState()
  if (!state.tabs.some((tab) => tab.id === opts.termId)) {
    throw new Error(tr('capture.terminal_not_found_connect_first'))
  }
  const useCompose = opts.compose ?? composeOn()
  const prevCols =
    opts.cols && opts.cols > 0 ? terminalPool.applyTempCols(opts.termId, opts.cols) : null
  try {
    if (prevCols) await new Promise((resolve) => requestAnimationFrame(resolve))
    if (!useCompose) {
      if (state.activeTabId !== opts.termId) state.setActiveTab(opts.termId)
      await waitVisible(opts.termId)
    }

    if (opts.mode === 'viewport') {
      if (useCompose) {
        const info = terminalPool.pageInfo(opts.termId)
        if (!info) throw new Error(tr('capture.terminal_is_not_on_screen'))
        const start = info.viewportY
        const end = Math.min(info.length, start + Math.max(1, info.rows))
        if (end <= start) throw new Error(tr('capture.nothing_to_capture'))
        const done = await captureReplay(opts.termId, start, end, info.length, start, end)
        const last = end - 1
        return { paths: done.paths, note: tr('capture.current_screen_is_lines_from_to', { from: start, to: Math.max(start, last) }) }
      }
      const shot = await grab(opts.termId)
      const paths = await window.api.capture.save([shot.png])
      const last = shot.viewportY + shot.rows - 1
      return { paths, note: tr('capture.current_screen_is_lines_from_to', { from: shot.viewportY, to: Math.max(shot.viewportY, last) }) }
    }

    const info = terminalPool.pageInfo(opts.termId)
    if (!info) throw new Error(tr('capture.terminal_is_not_on_screen'))
    const rows = Math.max(1, info.rows)
    const total = info.length
    const wantStart = opts.startLine ?? 0
    let wantEnd = opts.endLine ?? total
    let start = wantStart
    let end = wantEnd
    if (opts.cropOnly) {
      if (start >= total) throw new Error(tr('capture.line_number_beyond_the_buffer_total_lines_in_tot', { total }))
      end = Math.min(end, total)
      wantEnd = end
      if (end <= start) throw new Error(tr('capture.no_lines_in_that_range'))
    } else if (end <= start) {
      end = start + rows
      wantEnd = end
    }
    const maxRows = rows * MAX_PAGES
    const explicit = opts.startLine !== undefined || opts.endLine !== undefined
    if (!explicit && end - start > maxRows) start = end - maxRows
    const capped = Math.min(end, start + maxRows)
    if (useCompose) return await captureReplay(opts.termId, start, capped, total, wantStart, wantEnd)
    const saved = info.viewportY
    const shots: PageShot[] = []
    const deadline = performance.now() + CAPTURE_BUDGET_MS
    let covered = start
    try {
      const pageCap = end - start <= rows ? 1 : MAX_PAGES
      while (covered < capped && shots.length < pageCap) {
        if (shots.length > 0 && performance.now() >= deadline) break
        await scrollSettled(opts.termId, covered)
        const shot = await grab(opts.termId)
        const visibleEnd = shot.viewportY + shot.rows
        if (visibleEnd <= covered) break
        const skipRows = Math.max(0, covered - shot.viewportY)
        const keepRows = Math.min(visibleEnd, capped) - covered
        if (keepRows <= 0) break
        shots.push({ png: shot.png, skipRows, keepRows, rows: shot.rows })
        covered += keepRows
      }
    } finally {
      terminalPool.scrollTo(opts.termId, saved)
    }
    if (shots.length === 0) throw new Error(tr('capture.nothing_to_capture'))

    const longPaths = await window.api.capture.save(await stitch(shots))
    const rangeNote = bufferNote(total, start, covered, wantStart, wantEnd)
    if (opts.cropOnly) return { paths: longPaths, note: rangeNote }
    const framePaths = await window.api.capture.save(shots.map((shot) => shot.png))
    if (shots.length === 1 && shots[0]?.skipRows === 0 && shots[0].keepRows === shots[0].rows) {
      return { paths: framePaths, note: rangeNote }
    }
    const note = tr('capture.frames_screenshots_are_live_captures_long_are_st', { frames: framePaths.length, long: longPaths.length, range: rangeNote })
    return { paths: [...framePaths, ...longPaths], note }
  } finally {
    if (prevCols) prevCols()
  }
}

const COMPOSE_FAILED = tr('capture.compositing_produced_no_image_turn_off_compose_i')

function composeOn(): boolean {
  return useAppStore.getState().appearance.experimentalScreenshot
}

async function captureReplay(
  termId: string,
  start: number,
  capped: number,
  total: number,
  wantStart: number,
  wantEnd: number
): Promise<CaptureDone> {
  const drawn = await replayCanvases(termId, start, capped)
  return deliverReplay(drawn.pngs, total, start, drawn.covered, wantStart, wantEnd)
}

function fallbackCellMetrics(look: TermLook): { cellWidth: number; cellHeight: number } {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  let width = look.fontSize * 0.6
  if (ctx) {
    ctx.font = `${look.fontSize}px ${look.fontFamily}`
    const measured = ctx.measureText('M').width
    if (measured > 1) width = measured
  }
  return {
    cellWidth: Math.max(4, width),
    cellHeight: Math.max(8, Math.ceil(look.fontSize * (look.lineHeight || 1.2)))
  }
}

async function replayCanvases(
  termId: string,
  start: number,
  capped: number
): Promise<{ pngs: Uint8Array[]; covered: number }> {
  const look = terminalPool.look(termId)
  if (!look) throw new Error(tr('capture.terminal_is_not_on_screen'))
  const rect = terminalPool.screenRect(termId)
  const fallback = rect ? null : fallbackCellMetrics(look)
  const cellWidth = rect ? rect.width / look.cols : fallback!.cellWidth
  const cellHeight = rect ? rect.height / look.rows : fallback!.cellHeight
  const pageRows = Math.max(1, look.rows)
  const deadline = performance.now() + CAPTURE_BUDGET_MS
  const pngs: Uint8Array[] = []
  let covered = start
  while (covered < capped && pngs.length < MAX_PAGES) {
    if (pngs.length > 0 && performance.now() >= deadline) break
    const chunkEnd = Math.min(capped, covered + pageRows)
    pngs.push(await paintRange(look, termId, covered, chunkEnd, cellWidth, cellHeight))
    covered = chunkEnd
  }
  if (pngs.length === 0) throw new Error(tr('capture.nothing_to_capture'))
  return { pngs, covered }
}

async function paintRange(
  _look: TermLook,
  termId: string,
  start: number,
  end: number,
  cellWidth: number,
  cellHeight: number
): Promise<Uint8Array> {
  try {
    const png = await terminalPool.composeRange(termId, start, end, cellWidth, cellHeight)
    if (!png) throw new Error(tr('capture.terminal_is_not_on_screen'))
    return png
  } catch (error) {
    if (error instanceof Error && error.message === tr('capture.terminal_is_not_on_screen')) throw error
    throw new Error(COMPOSE_FAILED)
  }
}

async function deliverReplay(
  pngs: Uint8Array[],
  total: number,
  start: number,
  covered: number,
  wantStart: number,
  wantEnd: number
): Promise<CaptureDone> {
  const images =
    pngs.length === 1 ? pngs : await stitch(pngs.map((png) => ({ png, skipRows: 0, keepRows: 1, rows: 1 })))
  const paths = await window.api.capture.save(images)
  return { paths, note: bufferNote(total, start, covered, wantStart, wantEnd) }
}

/** 没截全时必须写出来。以前先把起点收到末尾，截完又刚好盖住这段，提示就不会出现。 */
function bufferNote(total: number, from: number, covered: number, wantStart: number, wantEnd: number): string {
  const to = Math.max(from, covered - 1)
  const text = tr('capture.buffer_has_total_lines_captured_lines_from_to', { total, from, to })
  if (from > wantStart || covered < wantEnd) return tr('capture.over_limit', { text })
  return text
}

let captureTail: Promise<void> = Promise.resolve()

export function runCapture(job: CaptureRun): Promise<void> {
  const run = captureTail.then(() => finishCapture(job))
  captureTail = run.then(
    () => undefined,
    () => undefined
  )
  return run
}

async function finishCapture(job: CaptureRun): Promise<void> {
  try {
    const done = await captureTerminalView(job)
    window.api.capture.reply({ id: job.id, paths: done.paths, note: done.note })
  } catch (error) {
    window.api.capture.reply({
      id: job.id,
      error: error instanceof Error ? error.message : String(error)
    })
  }
}

/** 等滚动停稳再拍，避免大缓冲还在重绘时调用 capturePage。 */
async function scrollSettled(termId: string, line: number): Promise<void> {
  terminalPool.scrollTo(termId, line)
  let previous = -1
  for (let i = 0; i < 6; i += 1) {
    await paint()
    const info = terminalPool.pageInfo(termId)
    if (!info || info.viewportY === previous) return
    previous = info.viewportY
  }
}

async function grab(termId: string): Promise<{ png: Uint8Array; viewportY: number; rows: number }> {
  await paint()
  const rect = terminalPool.screenRect(termId)
  const info = terminalPool.pageInfo(termId)
  if (!rect || !info) throw new Error(tr('capture.terminal_is_not_on_screen'))
  return { png: await shoot(rect), viewportY: info.viewportY, rows: info.rows }
}

/** 窗口实拍会把盖在终端上的弹窗和菜单一起拍进去。拍的时候藏起来，拍完恢复。 */
async function shoot(rect: CaptureRect): Promise<Uint8Array> {
  const hidden = hideFloaters()
  try {
    if (hidden.length > 0) await paint()
    return await window.api.capture.page(rect)
  } finally {
    showFloaters(hidden)
  }
}

const FLOATERS = [
  '[data-slot="dialog-overlay"]',
  '[data-slot="dialog-content"]',
  '[data-slot="context-menu-content"]'
].join(',')

function hideFloaters(): HTMLElement[] {
  const hidden: HTMLElement[] = []
  for (const node of document.querySelectorAll<HTMLElement>(FLOATERS)) {
    node.dataset.shotVisibility = node.style.visibility
    node.style.visibility = 'hidden'
    hidden.push(node)
  }
  return hidden
}

function showFloaters(nodes: HTMLElement[]): void {
  for (const node of nodes) {
    node.style.visibility = node.dataset.shotVisibility ?? ''
    delete node.dataset.shotVisibility
  }
}

function paint(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))
  })
}

async function waitVisible(termId: string): Promise<void> {
  const deadline = performance.now() + 2000
  while (performance.now() < deadline) {
    if (terminalPool.screenRect(termId)) return
    await new Promise((resolve) => requestAnimationFrame(resolve))
  }
  throw new Error(tr('capture.terminal_is_not_on_screen'))
}

async function stitch(shots: PageShot[]): Promise<Uint8Array[]> {
  const images = await Promise.all(shots.map((shot) => loadImage(shot.png)))
  const slices = images.map((image, index) => crop(image, shots[index]!))
  const width = slices[0]?.image.width ?? 0
  if (width < 2) throw new Error(tr('capture.the_screenshot_is_empty'))
  const pages: Array<{ image: ImageBitmap; sy: number; sh: number }[]> = []
  let batch: Array<{ image: ImageBitmap; sy: number; sh: number }> = []
  let batchHeight = 0
  for (const slice of slices) {
    if (batch.length > 0 && batchHeight + slice.sh > MAX_STITCH_HEIGHT) {
      pages.push(batch)
      batch = []
      batchHeight = 0
    }
    batch.push(slice)
    batchHeight += slice.sh
  }
  if (batch.length > 0) pages.push(batch)

  return await Promise.all(pages.map(async (group) => {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = group.reduce((sum, slice) => sum + slice.sh, 0)
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error(tr('capture.compose_failed'))
    ctx.imageSmoothingEnabled = false
    let y = 0
    for (const slice of group) {
      ctx.drawImage(
        slice.image,
        0,
        slice.sy,
        slice.image.width,
        slice.sh,
        0,
        y,
        width,
        slice.sh
      )
      y += slice.sh
    }
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    if (!blob) throw new Error(tr('capture.compose_failed'))
    return new Uint8Array(await blob.arrayBuffer())
  }))
}

/** 整屏原样保留。不满一屏时只留底部新出现的行，按行高从实拍图上裁。 */
function crop(image: ImageBitmap, shot: PageShot): { image: ImageBitmap; sy: number; sh: number } {
  if (shot.skipRows === 0 && shot.keepRows === shot.rows) {
    return { image, sy: 0, sh: image.height }
  }
  const rowPx = image.height / shot.rows
  const sy = Math.min(image.height - 1, Math.round(shot.skipRows * rowPx))
  const bottom = Math.min(image.height, Math.round((shot.skipRows + shot.keepRows) * rowPx))
  return { image, sy, sh: Math.max(1, bottom - sy) }
}

function loadImage(png: Uint8Array): Promise<ImageBitmap> {
  const buffer = png.buffer.slice(png.byteOffset, png.byteOffset + png.byteLength) as ArrayBuffer
  // CSP 只允许 data:，用 createImageBitmap 解码，避免为截图放开 blob:
  return createImageBitmap(new Blob([buffer], { type: 'image/png' })).catch(() => {
    throw new Error(tr('capture.decode_failed'))
  })
}

export type { CaptureRect }
