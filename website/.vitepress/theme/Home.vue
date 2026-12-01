<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useData, withBase } from 'vitepress'
import DotField from './components/DotField.vue'
import ProductStage from './components/ProductStage.vue'
import SignalStrip from './components/SignalStrip.vue'
import { initSmoothScroll, prefersReduced, hasFinePointer, loadMotion } from './motion/engine'

const VERSION = '0.11.1'
const REPO = 'https://github.com/xy200303/termpilot'
const RELEASE_TAG = `${REPO}/releases/tag/v${VERSION}`
const DL = `${REPO}/releases/latest/download`
const DOWNLOADS = {
  win: `${DL}/TermPilot.Setup.${VERSION}.exe`,
  mac: `${DL}/TermPilot-${VERSION}-arm64.dmg`,
  linux: `${DL}/TermPilot-${VERSION}.AppImage`
}

const BUILD_CODE = `git clone https://github.com/xy200303/termpilot.git
cd termpilot
npm install && npm run dist:win  # dist:mac / dist:linux`

const { t, tm } = useI18n()
const { lang } = useData()

const isEn = computed(() => lang.value.startsWith('en'))
const localePrefix = computed(() => (isEn.value ? '/en' : ''))
const downloadLink = computed(() => withBase(`${localePrefix.value}/download`))
const docsLink = computed(() => withBase(`${localePrefix.value}/guide/quickstart`))
const changelogLink = computed(() => withBase(`${localePrefix.value}/changelog`))

const announcement = computed(() => ({
  version: `v${VERSION}`,
  text: t('home.announcement'),
  link: RELEASE_TAG
}))

const heroLines = computed(() => tm('home.hero.lines') as string[])
const heroOffset = computed(() => heroLines.value[0]?.length ?? 0)
const heroEl = ref<HTMLElement | null>(null)
const shotEl = ref<HTMLElement | null>(null)
const copiedBuild = ref(false)

const stats = computed(() => tm('home.stats') as Array<{ value: string; label: string; note: string }>)
const tracks = computed(
  () => tm('home.tracks') as Array<{ key: string; badge: string; title: string; summary: string; points: string[] }>
)
const archCoreItems = computed(() => tm('home.arch.coreItems') as string[])
const shots = computed(() => tm('home.shots') as Array<{ src: string; title: string; text: string }>)
const steps = computed(() => tm('home.steps') as Array<{ code: string; title: string; text: string }>)
const privacy = computed(() => tm('home.privacy') as Array<{ title: string; text: string }>)
const compare = computed(() => tm('home.compare') as { cols: string[]; rows: string[][] })
const specs = computed(() => tm('home.specs') as string[][])
const changelog = computed(() => tm('home.changelog') as Array<{ version: string; items: string[] }>)
const faqs = computed(() => tm('home.faqs') as Array<{ q: string; a: string }>)

const copyBuildCmd = async () => {
  try {
    await navigator.clipboard.writeText(BUILD_CODE)
    copiedBuild.value = true
    setTimeout(() => {
      copiedBuild.value = false
    }, 1800)
  } catch {
    /* clipboard blocked */
  }
}

let observer: IntersectionObserver | null = null
const teardowns: Array<() => void> = []

onMounted(async () => {
  const ld = document.createElement('script')
  ld.type = 'application/ld+json'
  ld.id = 'faq-jsonld'
  ld.textContent = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.value.map((item) => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a }
    }))
  })
  document.head.appendChild(ld)

  observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-in')
          observer?.unobserve(entry.target)
        }
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 }
  )
  document.querySelectorAll('.reveal').forEach((el) => observer?.observe(el))

  const reduced = prefersReduced()
  if (!reduced) teardowns.push(await initSmoothScroll())

  const { animate, scroll } = await loadMotion()

  const hero = heroEl.value
  const field = hero?.querySelector<HTMLElement>('.dot-field')
  if (hero && field && !reduced) {
    teardowns.push(
      scroll(animate(field, { y: [0, -56] }, { ease: 'linear' }), {
        target: hero,
        offset: ['start start', 'end start']
      })
    )
  }

  const frame = shotEl.value
  if (frame && !reduced && hasFinePointer()) {
    let ctrl: { stop: () => void } | null = null
    const aim = (rx: number, ry: number, stiffness = 150) => {
      ctrl?.stop()
      ctrl = animate(frame, { rotateX: rx, rotateY: ry }, { type: 'spring', stiffness, damping: 24 })
    }
    const onMove = (e: PointerEvent) => {
      const r = frame.getBoundingClientRect()
      const nx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2)
      const ny = (e.clientY - (r.top + r.height / 2)) / (r.height / 2)
      const cx = Math.max(-1, Math.min(1, nx))
      const cy = Math.max(-1, Math.min(1, ny))
      aim(-cy * 1.8, cx * 2.4)
    }
    const reset = () => aim(0, 0, 190)
    window.addEventListener('pointermove', onMove, { passive: true })
    frame.addEventListener('pointerleave', reset)
    teardowns.push(() => {
      ctrl?.stop()
      window.removeEventListener('pointermove', onMove)
      frame.removeEventListener('pointerleave', reset)
    })
  }
})

onBeforeUnmount(() => {
  observer?.disconnect()
  document.getElementById('faq-jsonld')?.remove()
  for (const fn of teardowns) fn()
})
</script>

<template>
  <div class="landing">
    <div class="topline" />

    <!-- Hero -->
    <header ref="heroEl" class="hero">
      <div class="hero-sheen" aria-hidden="true" />
      <DotField class="hero-field" :gap="22" :radius="140" :push="32" />
      <div class="hero-inner">
        <a class="notice" :href="announcement.link" target="_blank" rel="noopener">
          <span class="notice-tag tnum">{{ announcement.version }}</span>
          <span class="notice-text">{{ announcement.text }}</span>
          <span class="notice-arrow" aria-hidden="true">→</span>
        </a>

        <h1 class="hero-title">
          <span v-for="(line, li) in heroLines" :key="li" class="line">
            <span
              v-for="(ch, ci) in [...line]"
              :key="ci"
              class="ch"
              :style="{ '--ci': (li ? heroOffset : 0) + ci }"
              >{{ ch }}</span
            >
          </span>
        </h1>

        <p class="hero-sub">
          {{ t('home.hero.sub') }}
        </p>

        <div class="hero-cta">
          <a v-press class="btn primary" :href="downloadLink">
            {{ t('home.cta.download') }}
            <span class="arw" aria-hidden="true">→</span>
          </a>
          <a v-press class="btn ghost" :href="docsLink">{{ t('home.cta.docs') }}</a>
          <a v-press class="btn text" :href="REPO" target="_blank" rel="noopener">{{ t('home.cta.github') }}</a>
        </div>
        <p class="plat">{{ t('home.plat') }}</p>

        <div class="hero-shot">
          <div ref="shotEl" class="shot-frame">
            <ProductStage />
          </div>
        </div>
      </div>
      <SignalStrip class="hero-signal" :height="72" :lines="3" />
    </header>

    <!-- Precision Metrics Strip -->
    <section class="stats">
      <div class="wrap stats-grid">
        <div v-for="s in stats" :key="s.label" class="stat reveal">
          <div class="stat-value tnum">{{ s.value }}</div>
          <div class="stat-label">{{ s.label }}</div>
          <div class="stat-note">{{ s.note }}</div>
        </div>
      </div>
    </section>

    <!-- Bento Pillars -->
    <section class="section">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.tracks') }}</h2>
        <div class="bento-grid">
          <article v-for="item in tracks" :key="item.key" v-spot class="bento-card reveal">
            <div class="bento-top">
              <div class="bento-icon" aria-hidden="true">
                <svg v-if="item.key === 'connect'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="3" y="4" width="18" height="6" rx="1.5" />
                  <rect x="3" y="14" width="18" height="6" rx="1.5" />
                  <circle cx="7" cy="7" r="1" fill="currentColor" />
                  <circle cx="7" cy="17" r="1" fill="currentColor" />
                </svg>
                <svg v-else-if="item.key === 'desktop'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                  <rect x="2.5" y="4" width="19" height="13" rx="2" />
                  <path d="M8 20h8M12 17v3" stroke-linecap="round" />
                </svg>
                <svg v-else-if="item.key === 'operate'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
                  <rect x="3" y="4" width="18" height="16" rx="2" />
                  <path d="m7.5 9.5 3 2.5-3 2.5m5 0h4" />
                </svg>
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round">
                  <path d="M3 7.5A1.5 1.5 0 0 1 4.5 6h4.8l2 2.2h8.2A1.5 1.5 0 0 1 21 9.7v8.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5v-11Z" />
                </svg>
              </div>
              <span class="bento-badge">{{ item.badge }}</span>
            </div>
            <h3>{{ item.title }}</h3>
            <p class="bento-sum">{{ item.summary }}</p>
            <ul>
              <li v-for="p in item.points" :key="p">{{ p }}</li>
            </ul>
          </article>
        </div>
      </div>
    </section>

    <!-- Dual Loopback Architecture -->
    <section class="section dim">
      <div class="wrap">
        <div class="sec-head reveal">
          <h2>{{ t('home.headings.arch') }}</h2>
          <p class="sec-sub">{{ t('home.arch.sub') }}</p>
        </div>

        <div class="arch-board reveal">
          <div class="arch-col side">
            <div class="arch-tag blue">POST / GET · 127.0.0.1/mcp</div>
            <h3>{{ t('home.arch.mcpTitle') }}</h3>
            <div class="arch-mono">{{ t('home.arch.mcpClients') }}</div>
            <p>{{ t('home.arch.mcpDesc') }}</p>
          </div>

          <div class="arch-col center">
            <div class="arch-tag brass">MAIN PROCESS · ELECTRON + SQLITE</div>
            <h3>{{ t('home.arch.coreTitle') }}</h3>
            <ul class="arch-core-list">
              <li v-for="ci in archCoreItems" :key="ci">{{ ci }}</li>
            </ul>
          </div>

          <div class="arch-col side">
            <div class="arch-tag emerald">GET / POST · 127.0.0.1/api</div>
            <h3>{{ t('home.arch.apiTitle') }}</h3>
            <div class="arch-mono">{{ t('home.arch.apiClients') }}</div>
            <p>{{ t('home.arch.apiDesc') }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Real Dark-Mode Screenshots Gallery -->
    <section class="section">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.shots') }}</h2>
        <div class="shots-grid">
          <figure v-for="s in shots" :key="s.src" v-lift="3" v-spot class="shot-card reveal">
            <div class="shot-img-wrap">
              <img :src="s.src" :alt="s.title" width="1600" height="1000" loading="lazy" />
            </div>
            <figcaption>
              <b>{{ s.title }}</b>
              <span>{{ s.text }}</span>
            </figcaption>
          </figure>
        </div>
      </div>
    </section>

    <!-- 6-Step Workflow -->
    <section class="section dim">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.steps') }}</h2>
        <ol class="steps">
          <li v-for="(s, i) in steps" :key="s.title" class="step reveal">
            <div class="step-head">
              <span class="step-no tnum">0{{ i + 1 }}</span>
              <span class="step-code">{{ s.code }}</span>
            </div>
            <h3>{{ s.title }}</h3>
            <p>{{ s.text }}</p>
          </li>
        </ol>
      </div>
    </section>

    <!-- Session Continuity Comparison -->
    <section class="section">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.compare') }}</h2>
        <div class="table-wrap reveal">
          <table class="compare">
            <thead>
              <tr>
                <th></th>
                <th v-for="c in compare.cols" :key="c">{{ c }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="row in compare.rows" :key="row[0]">
                <th>{{ row[0] }}</th>
                <td v-for="(cell, ci) in row.slice(1)" :key="ci" :class="{ highlight: ci === compare.cols.length - 1 }">
                  {{ cell }}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <!-- Local-First Security Boundaries -->
    <section class="section dim">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.privacy') }}</h2>
        <div class="privacy-grid">
          <div v-for="(p, idx) in privacy" :key="p.title" class="privacy-card reveal">
            <div class="p-icon" aria-hidden="true">
              <svg v-if="idx === 0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              <svg v-else-if="idx === 1" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">
                <circle cx="12" cy="12" r="9" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            </div>
            <h3>{{ p.title }}</h3>
            <p>{{ p.text }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- Technical Specs + Build from Source -->
    <section class="section">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.specs') }}</h2>
        <div class="specs-layout">
          <table class="specs reveal">
            <tbody>
              <tr v-for="row in specs" :key="row[0]">
                <th>{{ row[0] }}</th>
                <td>{{ row[1] }}</td>
              </tr>
            </tbody>
          </table>

          <div class="oss-card reveal">
            <div class="oss-head">
              <span>{{ t('home.oss.title') }}</span>
              <button type="button" class="copy-btn" @click="copyBuildCmd">
                {{ copiedBuild ? t('home.oss.copied') : t('home.oss.copy') }}
              </button>
            </div>
            <pre><code>{{ BUILD_CODE }}</code></pre>
            <p class="oss-note">
              {{ t('home.oss.lead') }}<a :href="REPO" target="_blank" rel="noopener">github.com/xy200303/termpilot</a>{{ t('home.oss.tail') }}
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Recent Changelog -->
    <section class="section dim">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.changelog') }}</h2>
        <div class="changelog">
          <div v-for="c in changelog" :key="c.version" class="release-card reveal">
            <div class="release-ver tnum">v{{ c.version }}</div>
            <ul>
              <li v-for="item in c.items" :key="item">{{ item }}</li>
            </ul>
          </div>
        </div>
        <p class="more reveal">
          <a :href="changelogLink">{{ t('home.links.changelogMore') }}</a> ·
          <a :href="`${REPO}/blob/main/CHANGELOG.md`" target="_blank" rel="noopener">{{ t('home.links.changelogRepo') }}</a>
        </p>
      </div>
    </section>

    <!-- FAQs -->
    <section class="section">
      <div class="wrap">
        <h2 class="reveal">{{ t('home.headings.faqs') }}</h2>
        <div class="faqs">
          <details v-for="f in faqs" :key="f.q" class="faq reveal">
            <summary>{{ f.q }}</summary>
            <p>{{ f.a }}</p>
          </details>
        </div>
      </div>
    </section>

    <!-- Final Download CTA -->
    <section class="final">
      <div class="wrap final-inner">
        <h2 class="reveal">{{ t('home.headings.final') }}</h2>
        <div class="cta reveal">
          <a v-press class="btn primary" :href="DOWNLOADS.win">{{ t('home.final.win') }}</a>
          <a v-press class="btn ghost" :href="DOWNLOADS.mac">{{ t('home.final.mac') }}</a>
          <a v-press class="btn ghost" :href="DOWNLOADS.linux">{{ t('home.final.linux') }}</a>
          <a v-press class="btn text" :href="downloadLink">{{ t('home.final.all') }} →</a>
        </div>
        <p class="fine reveal">{{ t('home.final.fine') }}</p>
      </div>
    </section>
  </div>
</template>

<style scoped>
.wrap {
  max-width: var(--yc-container);
  margin: 0 auto;
  padding: 0 24px;
}

.topline {
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(96, 165, 250, 0.5), rgba(196, 165, 116, 0.4), transparent);
}

/* ---------------------------------------------------------------- Hero */
.hero {
  position: relative;
  overflow: hidden;
  padding: 88px 24px 0;
}
.hero-sheen {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(960px 440px at 50% -8%, rgba(59, 130, 246, 0.16), transparent 72%),
    radial-gradient(640px 320px at 78% 18%, rgba(196, 165, 116, 0.08), transparent 70%);
  pointer-events: none;
}
.hero-field {
  mask-image: linear-gradient(#000 0 42%, transparent 88%);
}
.hero-inner {
  position: relative;
  max-width: 1080px;
  margin: 0 auto;
  text-align: center;
}
.hero-signal {
  margin: 56px -24px 0;
  width: calc(100% + 48px);
}

/* Release Notice Pill */
.notice {
  position: relative;
  z-index: 2;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  max-width: 100%;
  margin: 0 auto 28px;
  padding: 5px 13px 5px 6px;
  border-radius: 999px;
  font-size: 13px;
  color: var(--yc-ink-700);
  background: rgba(21, 28, 43, 0.85);
  border: 1px solid var(--yc-hairline);
  box-shadow: var(--yc-shadow-sm);
  text-decoration: none;
  transition: border-color 0.2s, color 0.2s;
}
.notice:hover {
  border-color: var(--yc-hairline-strong);
  color: var(--yc-ink-900);
}
.notice-tag {
  flex: none;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 700;
  color: #080a0f;
  background: var(--yc-accent);
}
.notice-text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notice-arrow {
  flex: none;
  color: var(--yc-ink-400);
  transition: transform 0.2s, color 0.2s;
}
.notice:hover .notice-arrow {
  transform: translateX(2px);
  color: var(--yc-ink-900);
}

.hero-title {
  font-size: clamp(34px, 5.3vw, 62px);
  font-weight: 800;
  line-height: 1.16;
  letter-spacing: -0.025em;
  color: var(--yc-ink-900);
  margin: 8px 0 0;
}
.hero-title .line {
  display: block;
  overflow: hidden;
  padding-bottom: 0.14em;
  margin-bottom: -0.14em;
}
.hero-title .ch {
  display: inline-block;
  white-space: pre;
  animation: tp-rise 0.88s cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: calc(var(--ci, 0) * 38ms + 0.1s);
  will-change: transform;
}
.hero-title .line:last-child .ch {
  color: var(--yc-accent);
}
@keyframes tp-rise {
  from {
    transform: translate3d(0, 108%, 0);
  }
  to {
    transform: translate3d(0, 0, 0);
  }
}

.hero-sub {
  margin: 22px auto 0;
  max-width: 680px;
  font-size: 17px;
  line-height: 1.78;
  color: var(--yc-ink-600);
  text-wrap: pretty;
  animation: tp-fade-up 0.78s cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: 0.55s;
}
@keyframes tp-fade-up {
  from {
    opacity: 0;
    transform: translate3d(0, 12px, 0);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

.hero-cta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  justify-content: center;
  align-items: center;
  margin-top: 32px;
  animation: tp-fade-up 0.78s cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: 0.66s;
}
.plat {
  margin-top: 16px;
  font-size: 13px;
  color: var(--yc-ink-400);
  animation: tp-fade-up 0.78s cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: 0.74s;
}

.hero-shot {
  position: relative;
  margin-top: 46px;
  perspective: 1800px;
  animation: tp-window-in 0.95s cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: 0.8s;
}
@keyframes tp-window-in {
  from {
    opacity: 0;
    transform: translate3d(0, 24px, 0) scale(0.988);
  }
  to {
    opacity: 1;
    transform: none;
  }
}

/* Buttons */
.cta {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 28px;
  align-items: center;
}
.btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  border-radius: var(--yc-radius-s);
  font-size: 15px;
  font-weight: 600;
  padding: 11px 22px;
  text-decoration: none;
  transition: background 0.16s ease, border-color 0.16s ease, color 0.16s ease;
}
.btn.primary {
  background: var(--yc-btn);
  color: var(--yc-btn-ink);
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.35);
}
.btn.primary:hover {
  background: var(--yc-btn-hover);
}
.btn.ghost {
  border: 1px solid var(--yc-hairline-strong);
  color: var(--yc-ink-900);
  background: var(--yc-surface);
}
.btn.ghost:hover {
  border-color: var(--yc-ink-600);
  background: var(--yc-surface-elevated);
}
.btn.text {
  color: var(--yc-ink-600);
  padding: 11px 8px;
}
.btn.text:hover {
  color: var(--yc-accent);
}
.btn .arw {
  display: inline-flex;
  transition: transform 0.2s cubic-bezier(0.16, 1, 0.3, 1);
}
.btn:hover .arw {
  transform: translateX(3px);
}

/* ---------------------------------------------------------------- Metrics Strip */
.stats {
  border-top: 1px solid var(--yc-hairline);
  border-bottom: 1px solid var(--yc-hairline);
  background: var(--yc-paper-dim);
}
.stats-grid {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
}
.stat {
  padding: 34px 22px;
  border-left: 1px solid var(--yc-hairline);
}
.stat:first-child {
  border-left: none;
}
.stat-value {
  font-size: clamp(28px, 3.2vw, 40px);
  font-weight: 800;
  letter-spacing: -0.025em;
  color: var(--yc-ink-900);
}
.stat-label {
  margin-top: 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--yc-ink-900);
}
.stat-note {
  margin-top: 4px;
  font-size: 13px;
  color: var(--yc-ink-400);
}

/* ---------------------------------------------------------------- Generic Sections */
.section {
  padding: var(--yc-section-y) 0;
}
.section.dim {
  background: var(--yc-paper-dim);
  border-top: 1px solid var(--yc-hairline);
  border-bottom: 1px solid var(--yc-hairline);
}
.section h2 {
  font-size: clamp(27px, 3.4vw, 38px);
  font-weight: 800;
  letter-spacing: -0.022em;
  line-height: 1.24;
  color: var(--yc-ink-900);
  margin: 0 0 40px;
  max-width: 24em;
}
.sec-head {
  margin-bottom: 36px;
}
.sec-head h2 {
  margin-bottom: 12px;
}
.sec-sub {
  margin: 0;
  max-width: 52em;
  font-size: 16px;
  line-height: 1.7;
  color: var(--yc-ink-600);
}

/* ---------------------------------------------------------------- Bento Cards */
.bento-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}
.bento-card {
  position: relative;
  padding: 28px;
  border-radius: var(--yc-radius-l);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
  box-shadow: var(--yc-shadow-sm);
  overflow: hidden;
  transition: border-color 0.2s ease;
}
.bento-card:hover {
  border-color: var(--yc-hairline-strong);
}
.bento-card::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(280px circle at var(--mx, 50%) var(--my, 0%), var(--yc-spot-glow), transparent 70%);
  opacity: 0;
  transition: opacity 0.24s;
  pointer-events: none;
}
@media (hover: hover) and (pointer: fine) {
  .bento-card:hover::after {
    opacity: 1;
  }
}
.bento-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}
.bento-icon {
  width: 38px;
  height: 38px;
  border-radius: 9px;
  background: var(--yc-surface-elevated);
  border: 1px solid var(--yc-hairline);
  color: var(--yc-accent);
  display: flex;
  align-items: center;
  justify-content: center;
}
.bento-icon svg {
  width: 19px;
  height: 19px;
}
.bento-badge {
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  color: var(--yc-ink-400);
}
.bento-card h3 {
  margin: 0;
  font-size: 20px;
  font-weight: 700;
  color: var(--yc-ink-900);
}
.bento-sum {
  margin: 10px 0 16px;
  font-size: 15px;
  line-height: 1.68;
  color: var(--yc-ink-600);
}
.bento-card ul {
  margin: 0;
  padding: 0;
  list-style: none;
}
.bento-card li {
  position: relative;
  font-size: 14px;
  line-height: 1.65;
  color: var(--yc-ink-700);
  padding: 8px 0 8px 16px;
  border-top: 1px solid var(--yc-hairline);
}
.bento-card li::before {
  content: '';
  position: absolute;
  left: 0;
  top: 16px;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--yc-accent);
}

/* ---------------------------------------------------------------- Dual Architecture Board */
.arch-board {
  display: grid;
  grid-template-columns: 1fr 1.15fr 1fr;
  gap: 18px;
}
.arch-col {
  padding: 26px;
  border-radius: var(--yc-radius-l);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
  box-shadow: var(--yc-shadow-sm);
}
.arch-col.center {
  background: linear-gradient(180deg, var(--yc-surface-elevated), var(--yc-surface));
  border-color: var(--yc-hairline-strong);
}
.arch-tag {
  display: inline-block;
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.03em;
  padding: 3px 8px;
  border-radius: 5px;
  margin-bottom: 14px;
}
.arch-tag.blue {
  background: rgba(59, 130, 246, 0.16);
  color: #93c5fd;
}
.arch-tag.brass {
  background: rgba(196, 165, 116, 0.16);
  color: #e2c99e;
}
.arch-tag.emerald {
  background: rgba(16, 185, 129, 0.16);
  color: #6ee7b7;
}
.arch-col h3 {
  margin: 0 0 10px;
  font-size: 18px;
  font-weight: 700;
  color: var(--yc-ink-900);
}
.arch-mono {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  padding: 7px 10px;
  border-radius: 6px;
  background: var(--yc-paper);
  border: 1px solid var(--yc-hairline);
  color: var(--yc-ink-700);
  margin-bottom: 12px;
}
.arch-col p {
  margin: 0;
  font-size: 14px;
  line-height: 1.68;
  color: var(--yc-ink-600);
}
.arch-core-list {
  margin: 12px 0 0;
  padding: 0;
  list-style: none;
}
.arch-core-list li {
  padding: 8px 0;
  border-top: 1px solid var(--yc-hairline);
  font-size: 14px;
  color: var(--yc-ink-700);
}

/* ---------------------------------------------------------------- Real Screenshots Grid */
.shots-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 24px;
}
.shot-card {
  margin: 0;
  position: relative;
  padding: 14px;
  border-radius: var(--yc-radius-l);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
  box-shadow: var(--yc-shadow-sm);
}
.shot-img-wrap {
  border-radius: 9px;
  overflow: hidden;
  border: 1px solid rgba(148, 163, 184, 0.16);
  background: #0d1117;
}
.shot-card img {
  width: 100%;
  height: auto;
  display: block;
}
.shot-card figcaption {
  margin-top: 14px;
  padding: 0 4px 2px;
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 14px;
  color: var(--yc-ink-600);
}
.shot-card figcaption b {
  color: var(--yc-ink-900);
  font-size: 15.5px;
  font-weight: 700;
}

/* ---------------------------------------------------------------- 6-Step Workflow */
.steps {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.step {
  padding: 22px;
  border-radius: var(--yc-radius-m);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
}
.step-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}
.step-no {
  font-family: var(--vp-font-family-mono);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--yc-accent);
}
.step-code {
  font-family: var(--vp-font-family-mono);
  font-size: 11.5px;
  padding: 2px 7px;
  border-radius: 5px;
  background: var(--yc-paper);
  border: 1px solid var(--yc-hairline);
  color: var(--yc-ink-600);
}
.step h3 {
  margin: 0 0 8px;
  font-size: 17px;
  font-weight: 700;
  color: var(--yc-ink-900);
}
.step p {
  margin: 0;
  font-size: 14px;
  line-height: 1.65;
  color: var(--yc-ink-600);
}

/* ---------------------------------------------------------------- Comparison Table */
.table-wrap {
  overflow-x: auto;
  border-radius: var(--yc-radius-m);
  border: 1px solid var(--yc-hairline);
  background: var(--yc-surface);
}
.compare {
  width: 100%;
  border-collapse: collapse;
  font-size: 14px;
  min-width: 740px;
}
.compare th,
.compare td {
  text-align: left;
  padding: 15px 18px;
  border-top: 1px solid var(--yc-hairline);
  vertical-align: top;
  line-height: 1.6;
}
.compare thead th {
  border-top: none;
  background: var(--yc-surface-elevated);
  font-size: 13.5px;
  font-weight: 700;
  color: var(--yc-ink-900);
}
.compare thead th:last-child {
  color: var(--yc-accent);
}
.compare tbody th {
  color: var(--yc-ink-900);
  font-weight: 600;
  white-space: nowrap;
}
.compare tbody td {
  color: var(--yc-ink-600);
}
.compare tbody td.highlight {
  color: var(--yc-ink-900);
  font-weight: 600;
  background: rgba(59, 130, 246, 0.06);
}

/* ---------------------------------------------------------------- Security Cards */
.privacy-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.privacy-card {
  padding: 24px;
  border-radius: var(--yc-radius-m);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
}
.p-icon {
  width: 36px;
  height: 36px;
  border-radius: 8px;
  background: var(--yc-surface-elevated);
  border: 1px solid var(--yc-hairline);
  color: var(--yc-brass);
  display: flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 14px;
}
.p-icon svg {
  width: 18px;
  height: 18px;
}
.privacy-card h3 {
  font-size: 17.5px;
  font-weight: 700;
  margin: 0 0 8px;
  color: var(--yc-ink-900);
}
.privacy-card p {
  margin: 0;
  font-size: 14px;
  line-height: 1.72;
  color: var(--yc-ink-600);
}

/* ---------------------------------------------------------------- Specs + Source Build */
.specs-layout {
  display: grid;
  grid-template-columns: 1.35fr 1fr;
  gap: 28px;
  align-items: start;
}
.specs {
  width: 100%;
  border-collapse: collapse;
  font-size: 14.5px;
}
.specs th,
.specs td {
  text-align: left;
  padding: 13px 10px;
  border-top: 1px solid var(--yc-hairline);
  vertical-align: top;
  line-height: 1.65;
}
.specs tr:first-child th,
.specs tr:first-child td {
  border-top: none;
}
.specs th {
  width: 148px;
  color: var(--yc-ink-900);
  font-weight: 600;
  white-space: nowrap;
}
.specs td {
  color: var(--yc-ink-600);
}

.oss-card {
  padding: 24px;
  border-radius: var(--yc-radius-l);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
  box-shadow: var(--yc-shadow-sm);
}
.oss-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
  font-size: 15px;
  font-weight: 700;
  color: var(--yc-ink-900);
}
.copy-btn {
  padding: 4px 10px;
  border-radius: 6px;
  border: 1px solid var(--yc-hairline-strong);
  background: var(--yc-surface-elevated);
  color: var(--yc-ink-700);
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
}
.copy-btn:hover {
  color: var(--yc-ink-900);
}
.oss-card pre {
  margin: 0;
  background: var(--yc-code-bg);
  color: var(--yc-code-ink);
  border: 1px solid var(--yc-hairline);
  border-radius: var(--yc-radius-s);
  padding: 16px 18px;
  font-size: 13px;
  line-height: 1.75;
  overflow-x: auto;
}
.oss-card pre code {
  font-family: var(--vp-font-family-mono);
}
.oss-note {
  margin: 14px 0 0;
  font-size: 13.5px;
  line-height: 1.7;
  color: var(--yc-ink-600);
}
.oss-note a {
  color: var(--yc-accent);
}

/* ---------------------------------------------------------------- Changelog */
.changelog {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 20px;
}
.release-card {
  padding: 24px;
  border-radius: var(--yc-radius-m);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
}
.release-ver {
  display: inline-block;
  font-family: var(--vp-font-family-mono);
  font-size: 15px;
  font-weight: 700;
  color: var(--yc-accent);
  margin-bottom: 12px;
}
.release-card ul {
  margin: 0;
  padding-left: 18px;
}
.release-card li {
  font-size: 14px;
  line-height: 1.68;
  color: var(--yc-ink-600);
  margin-bottom: 8px;
}
.more {
  margin-top: 28px;
  font-size: 14.5px;
}
.more a {
  color: var(--yc-accent);
}

/* ---------------------------------------------------------------- FAQs */
.faqs {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 0 44px;
}
.faq {
  border-top: 1px solid var(--yc-hairline);
  padding: 18px 0;
}
.faq summary {
  cursor: pointer;
  font-size: 15.5px;
  font-weight: 600;
  color: var(--yc-ink-900);
  list-style: none;
  position: relative;
  padding-right: 28px;
}
.faq summary::-webkit-details-marker {
  display: none;
}
.faq summary::after {
  content: '+';
  position: absolute;
  right: 4px;
  top: 0;
  font-weight: 400;
  color: var(--yc-ink-400);
  transition: transform 0.16s ease;
}
.faq[open] summary::after {
  transform: rotate(45deg);
}
.faq p {
  margin: 12px 0 0;
  font-size: 14px;
  line-height: 1.72;
  color: var(--yc-ink-600);
}

/* ---------------------------------------------------------------- Final CTA */
.final {
  padding: var(--yc-section-y) 0 calc(var(--yc-section-y) * 0.75);
  border-top: 1px solid var(--yc-hairline);
  background: radial-gradient(760px 320px at 50% 0%, rgba(59, 130, 246, 0.12), transparent 72%);
}
.final h2 {
  font-size: clamp(28px, 3.6vw, 40px);
  font-weight: 800;
  letter-spacing: -0.022em;
  color: var(--yc-ink-900);
  margin: 0;
  max-width: 20em;
}
.fine {
  margin-top: 32px;
  font-size: 13px;
  color: var(--yc-ink-400);
}

/* ---------------------------------------------------------------- Responsive */
@media (max-width: 960px) {
  .hero {
    padding-top: 64px;
  }
  .notice-text {
    white-space: normal;
  }
  .stats-grid {
    grid-template-columns: repeat(2, 1fr);
  }
  .stat:nth-child(3) {
    border-left: none;
  }
  .stat {
    border-top: 1px solid var(--yc-hairline);
  }
  .stat:nth-child(-n + 2) {
    border-top: none;
  }
  .bento-grid,
  .arch-board,
  .shots-grid,
  .steps,
  .privacy-grid,
  .specs-layout,
  .changelog,
  .faqs {
    grid-template-columns: 1fr;
  }
  .cta .btn.primary,
  .cta .btn.ghost,
  .hero-cta .btn.primary,
  .hero-cta .btn.ghost {
    flex: 1 1 auto;
  }
}

@media (max-width: 640px) {
  .hero-title {
    font-size: clamp(22px, 7.2vw, 34px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero-title .ch,
  .hero-sub,
  .hero-cta,
  .plat,
  .hero-shot {
    animation: none;
    opacity: 1;
    transform: none;
  }
}
</style>
