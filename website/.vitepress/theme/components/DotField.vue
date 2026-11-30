<script setup lang="ts">
/* ===========================================================================
   DotField · Interactive Distance-Field Dot Matrix (Light & Dark Aware)
   Pre-renders static dots to an offscreen canvas and repaints only displaced
   particles per frame (~1ms). Automatically adapts ink colors on theme switch.
   =========================================================================== */
import { onMounted, onUnmounted, ref } from 'vue'
import { prefersReduced } from '../motion/engine'

const props = withDefaults(
  defineProps<{
    gap?: number
    radius?: number
    push?: number
    alpha?: number
  }>(),
  { gap: 22, radius: 136, push: 30, alpha: 0.14 }
)

const canvas = ref<HTMLCanvasElement | null>(null)
let raf = 0
let teardown: (() => void) | null = null

onMounted(() => {
  const el = canvas.value
  if (!el) return
  const ctx = el.getContext('2d')
  if (!ctx) return

  let w = 0
  let h = 0
  let cols = 0
  let rows = 0
  let field = new Float32Array(0)
  let off: HTMLCanvasElement | null = null
  const pointer = { x: -1e4, y: -1e4, in: false }
  let reduced = prefersReduced()
  let isDark = !document.documentElement.classList.contains('light')

  const getStaticInk = () =>
    isDark ? `rgba(148, 163, 184, ${(props.alpha * 1.15).toFixed(3)})` : `rgba(23, 23, 22, ${props.alpha})`
  const getHotInk = () => (isDark ? 'rgba(96, 165, 250, 0.68)' : 'rgba(29, 78, 216, 0.58)')

  const staticLayer = () => {
    off = document.createElement('canvas')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    off.width = Math.max(1, Math.floor(w * dpr))
    off.height = Math.max(1, Math.floor(h * dpr))
    const octx = off.getContext('2d')
    if (!octx) return
    octx.setTransform(dpr, 0, 0, dpr, 0, 0)
    octx.fillStyle = getStaticInk()
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        octx.fillRect(c * props.gap - 0.75, r * props.gap - 0.75, 1.5, 1.5)
      }
    }
  }

  const draw = () => {
    if (off) {
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(off, 0, 0, w, h)
    }
    ctx.fillStyle = getHotInk()
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4
        const dx = field[i]
        const dy = field[i + 1]
        if (dx === 0 && dy === 0) continue
        const x = c * props.gap + dx
        const y = r * props.gap + dy
        const t = Math.min(1, Math.hypot(dx, dy) / props.push)
        if (t < 0.04) continue
        ctx.globalAlpha = t
        ctx.fillRect(x - 1.1, y - 1.1, 2.2, 2.2)
      }
    }
    ctx.globalAlpha = 1
  }

  const build = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = el.clientWidth
    h = el.clientHeight
    el.width = Math.max(1, Math.floor(w * dpr))
    el.height = Math.max(1, Math.floor(h * dpr))
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    cols = Math.ceil(w / props.gap) + 1
    rows = Math.ceil(h / props.gap) + 1
    field = new Float32Array(cols * rows * 4)
    staticLayer()
    draw()
  }

  const step = () => {
    const r2 = props.radius * props.radius
    const k = 0.055
    const damp = 0.86
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const i = (r * cols + c) * 4
        let dx = field[i]
        let dy = field[i + 1]
        let vx = field[i + 2]
        let vy = field[i + 3]
        if (!pointer.in && dx === 0 && dy === 0 && vx === 0 && vy === 0) continue
        if (pointer.in) {
          const px = pointer.x - (c * props.gap + dx)
          const py = pointer.y - (r * props.gap + dy)
          const d2 = px * px + py * py
          if (d2 < r2) {
            const d = Math.sqrt(d2) || 0.001
            const fall = (1 - d / props.radius) ** 2
            const f = (fall * props.push) / Math.max(d, 14)
            vx -= px * f * 0.12
            vy -= py * f * 0.12
          }
        }
        vx += -dx * k
        vy += -dy * k
        vx *= damp
        vy *= damp
        dx += vx
        dy += vy
        if (Math.abs(dx) < 0.02 && Math.abs(dy) < 0.02 && Math.abs(vx) < 0.02 && Math.abs(vy) < 0.02) {
          dx = dy = vx = vy = 0
        }
        field[i] = dx
        field[i + 1] = dy
        field[i + 2] = vx
        field[i + 3] = vy
      }
    }
    draw()
    raf = requestAnimationFrame(step)
  }

  const onMove = (e: PointerEvent) => {
    const rect = el.getBoundingClientRect()
    pointer.x = e.clientX - rect.left
    pointer.y = e.clientY - rect.top
    pointer.in = pointer.x > -40 && pointer.x < w + 40 && pointer.y > -40 && pointer.y < h + 40
  }
  const onLeave = () => {
    pointer.in = false
  }

  const themeObserver = new MutationObserver(() => {
    const nextDark = document.documentElement.classList.contains('dark')
    if (nextDark !== isDark) {
      isDark = nextDark
      staticLayer()
      draw()
    }
  })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })

  build()
  window.addEventListener('resize', build)
  if (!reduced && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', onMove, { passive: true })
    window.addEventListener('pointerleave', onLeave)
    raf = requestAnimationFrame(step)
  }

  const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
  const onPref = () => {
    reduced = mq.matches
    if (reduced) {
      cancelAnimationFrame(raf)
      raf = 0
      field.fill(0)
      draw()
    } else if (!raf) {
      raf = requestAnimationFrame(step)
    }
  }
  mq.addEventListener('change', onPref)

  teardown = () => {
    cancelAnimationFrame(raf)
    themeObserver.disconnect()
    mq.removeEventListener('change', onPref)
    window.removeEventListener('resize', build)
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerleave', onLeave)
  }
})

onUnmounted(() => teardown?.())
</script>

<template>
  <canvas ref="canvas" class="dot-field" aria-hidden="true" />
</template>

<style scoped>
.dot-field {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
}
</style>
