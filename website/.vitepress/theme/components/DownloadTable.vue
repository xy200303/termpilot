<script setup lang="ts">
import { useI18n } from 'vue-i18n'

const props = defineProps<{ version: string }>()

const { t } = useI18n()
const base = 'https://github.com/xy200303/termpilot/releases/latest/download'
const file = (name: string) => `${base}/${name}`

const platforms = [
  {
    key: 'windows',
    badge: 'x64',
    primaryLabel: `TermPilot.Setup.${props.version}.exe`,
    primaryUrl: file(`TermPilot.Setup.${props.version}.exe`),
    secondaryLabel: `TermPilot-${props.version}-win.zip`,
    secondaryUrl: file(`TermPilot-${props.version}-win.zip`)
  },
  {
    key: 'mac',
    badge: 'Apple Silicon',
    primaryLabel: `TermPilot-${props.version}-arm64.dmg`,
    primaryUrl: file(`TermPilot-${props.version}-arm64.dmg`),
    secondaryLabel: `TermPilot-${props.version}-arm64-mac.zip`,
    secondaryUrl: file(`TermPilot-${props.version}-arm64-mac.zip`)
  },
  {
    key: 'linux',
    badge: 'x64 · glibc >= 2.35',
    primaryLabel: `TermPilot-${props.version}.AppImage`,
    primaryUrl: file(`TermPilot-${props.version}.AppImage`),
    secondaryLabel: `termpilot_${props.version}_amd64.deb`,
    secondaryUrl: file(`termpilot_${props.version}_amd64.deb`)
  }
]
</script>

<template>
  <div class="dl-grid">
    <div v-for="p in platforms" :key="p.key" class="dl-card">
      <div class="dl-head">
        <div class="dl-icon" aria-hidden="true">
          <svg v-if="p.key === 'windows'" viewBox="0 0 24 24" fill="currentColor">
            <path d="M3 4.5 10.8 3.4v7.9H3V4.5zm8.9-1.2L21 2v9.3h-9.1V3.3zM3 12.6h7.8v7.9L3 19.4v-6.8zm8.9 0H21V22l-9.1-1.3v-8.1z" />
          </svg>
          <svg v-else-if="p.key === 'mac'" viewBox="0 0 24 24" fill="currentColor">
            <path d="M16.6 12.7c0-2.1 1.7-3.2 1.8-3.3-1-1.4-2.5-1.6-3.1-1.7-1.3-.1-2.6.8-3.2.8-.7 0-1.7-.8-2.8-.8-1.5 0-2.8.9-3.6 2.2-1.5 2.6-.4 6.5 1.1 8.6.7 1 1.6 2.2 2.7 2.1 1.1 0 1.5-.7 2.8-.7 1.3 0 1.7.7 2.8.7 1.2 0 1.9-1 2.6-2.1.8-1.2 1.2-2.3 1.2-2.4-.1 0-2.3-.9-2.3-3.4zM14.5 6.3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z" />
          </svg>
          <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="4" width="18" height="16" rx="3" />
            <path d="m8 9 3 3-3 3m5 0h3" />
          </svg>
        </div>
        <div>
          <div class="dl-title">{{ t(`download.table.${p.key}`) }}</div>
          <div class="dl-badge tnum">{{ p.badge }}</div>
        </div>
      </div>

      <a class="dl-primary" :href="p.primaryUrl">
        <span>{{ p.primaryLabel }}</span>
        <span aria-hidden="true">↓</span>
      </a>

      <div class="dl-secondary">
        <span>{{ t('download.table.altFormat') }}:</span>
        <a :href="p.secondaryUrl">{{ p.secondaryLabel }}</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dl-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 16px;
  margin: 24px 0 32px;
}
.dl-card {
  display: flex;
  flex-direction: column;
  padding: 20px;
  border-radius: var(--yc-radius-m);
  background: var(--yc-surface);
  border: 1px solid var(--yc-hairline);
  box-shadow: var(--yc-shadow-sm);
  transition: border-color 0.2s ease, transform 0.2s ease;
}
.dl-card:hover {
  border-color: var(--yc-hairline-strong);
  transform: translateY(-2px);
}
.dl-head {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  flex: 1;
  margin-bottom: 18px;
}
.dl-icon {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 38px;
  height: 38px;
  border-radius: 9px;
  background: var(--yc-paper-dim);
  color: var(--yc-ink-900);
  flex: none;
}
.dl-icon svg {
  width: 20px;
  height: 20px;
}
.dl-title {
  font-size: 15px;
  font-weight: 700;
  color: var(--yc-ink-900);
  line-height: 1.3;
}
.dl-badge {
  font-size: 12px;
  color: var(--yc-ink-400);
  margin-top: 2px;
}
.dl-primary {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 10px 13px;
  border-radius: var(--yc-radius-s);
  background: var(--yc-btn);
  color: var(--yc-btn-ink) !important;
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  font-weight: 600;
  text-decoration: none !important;
  transition: opacity 0.15s ease;
}
.dl-primary span:first-child {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dl-primary:hover {
  opacity: 0.9;
}
.dl-secondary {
  margin-top: 12px;
  padding-top: 10px;
  border-top: 1px solid var(--yc-hairline);
  font-size: 12.5px;
  color: var(--yc-ink-400);
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  align-items: baseline;
}
.dl-secondary a {
  font-family: var(--vp-font-family-mono);
  font-size: 12px;
  word-break: break-all;
}

@media (max-width: 900px) {
  .dl-grid {
    grid-template-columns: 1fr;
  }
}
</style>
