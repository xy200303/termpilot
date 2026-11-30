<script setup lang="ts">
import { computed, ref } from 'vue'
import { useI18n } from 'vue-i18n'

interface RealStageTab {
  id: string
  label: string
  badge: string
  src: string
  caption: string
}

const { t, tm } = useI18n()

const tabs = computed(() => tm('home.stage.tabs') as RealStageTab[])
const activeIndex = ref(0)

const current = computed(() => tabs.value[activeIndex.value] ?? tabs.value[0])
</script>

<template>
  <div class="stage-root">
    <!-- Real Screenshot Mode Switcher -->
    <div class="stage-tabs" role="tablist" :aria-label="t('home.stage.ariaLabel')">
      <button
        v-for="(item, idx) in tabs"
        :key="item.id"
        type="button"
        role="tab"
        class="stage-pill"
        :class="{ active: activeIndex === idx }"
        :aria-selected="activeIndex === idx"
        @click="activeIndex = idx"
      >
        <span class="pill-label">{{ item.label }}</span>
        <span class="pill-badge tnum">{{ item.badge }}</span>
      </button>
    </div>

    <!-- Real App Screenshot Frame -->
    <div v-if="current" class="shot-shell">
      <div class="shot-glow" aria-hidden="true" />
      <div class="shot-bezel">
        <img
          :key="current.src"
          class="shot-img"
          :src="current.src"
          :alt="`${current.label} — ${current.caption}`"
          width="1600"
          height="1000"
        />
      </div>
      <div class="shot-caption">
        <span class="cap-dot" aria-hidden="true" />
        <span class="cap-title">{{ current.label }}</span>
        <span class="cap-sep" aria-hidden="true">·</span>
        <span class="cap-desc">{{ current.caption }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stage-root {
  text-align: center;
}

.stage-tabs {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin-bottom: 18px;
}

.stage-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border-radius: 999px;
  border: 1px solid var(--yc-hairline);
  background: rgba(16, 21, 32, 0.85);
  color: var(--yc-ink-600);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition: border-color 0.18s ease, color 0.18s ease, background 0.18s ease;
}
.stage-pill:hover {
  border-color: var(--yc-hairline-strong);
  color: var(--yc-ink-900);
  background: var(--yc-surface-elevated);
}
.stage-pill.active {
  background: rgba(59, 130, 246, 0.16);
  color: #f8fafc;
  border-color: rgba(96, 165, 250, 0.55);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.08);
}

.pill-badge {
  font-family: var(--vp-font-family-mono);
  font-size: 11px;
  font-weight: 500;
  padding: 1px 6px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.14);
  color: var(--yc-ink-600);
}
.stage-pill.active .pill-badge {
  background: rgba(96, 165, 250, 0.22);
  color: #93c5fd;
}

.shot-shell {
  position: relative;
}
.shot-glow {
  position: absolute;
  inset: -24px 6% 20%;
  background: radial-gradient(ellipse at 50% 0%, rgba(59, 130, 246, 0.22), transparent 68%);
  filter: blur(28px);
  pointer-events: none;
  z-index: 0;
}
.shot-bezel {
  position: relative;
  z-index: 1;
  border-radius: 14px;
  padding: 6px;
  background: linear-gradient(180deg, rgba(148, 163, 184, 0.2) 0%, rgba(148, 163, 184, 0.06) 100%);
  box-shadow: var(--yc-shadow-lg);
}
.shot-img {
  display: block;
  width: 100%;
  height: auto;
  border-radius: 10px;
  background: #0d1117;
  animation: shot-fade 0.26s ease-out;
}
@keyframes shot-fade {
  from {
    opacity: 0.72;
  }
  to {
    opacity: 1;
  }
}

.shot-caption {
  position: relative;
  z-index: 1;
  margin-top: 14px;
  display: inline-flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--yc-ink-600);
}
.cap-dot {
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: #22c55e;
  box-shadow: 0 0 8px rgba(34, 197, 94, 0.6);
}
.cap-title {
  color: var(--yc-ink-900);
  font-weight: 600;
}
.cap-sep {
  color: var(--yc-ink-400);
}

@media (prefers-reduced-motion: reduce) {
  .shot-img {
    animation: none;
  }
}
</style>
