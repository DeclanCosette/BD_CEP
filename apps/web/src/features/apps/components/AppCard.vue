<script setup lang="ts">
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { AppItem } from '../api';
import { MOUNT_LABELS, STATUS_LABELS } from '../api';

const props = defineProps<{ app: AppItem }>();
const emit = defineEmits<{ open: [app: AppItem] }>();

const interactive = () => props.app.status === 'mounted' && props.app.canEnter;
</script>

<template>
  <article
    class="app-card"
    :class="{ 'app-card--clickable': interactive() }"
    :role="interactive() ? 'button' : undefined"
    :tabindex="interactive() ? 0 : undefined"
    @click="interactive() && emit('open', app)"
    @keydown.enter="interactive() && emit('open', app)"
  >
    <span class="app-status" :class="`app-status--${app.status}`">{{ STATUS_LABELS[app.status] }}</span>

    <div class="app-card__top">
      <span class="app-icon" aria-hidden="true">
        <img v-if="app.iconUrl" :src="app.iconUrl" :alt="''" loading="lazy" />
        <BaseIcon v-else name="app" :size="22" />
      </span>
      <div class="app-card__ident">
        <p class="app-type">{{ app.type }}</p>
        <h3 class="app-name">{{ app.name }}</h3>
      </div>
    </div>

    <p class="app-desc">{{ app.description }}</p>

    <div class="app-meta">
      <span>{{ MOUNT_LABELS[app.mountType] }}</span>
      <span v-if="app.meta">· {{ app.meta }}</span>
    </div>

    <p v-if="app.offlineNotice" class="app-offline">{{ app.offlineNotice }}</p>

    <div class="app-go">
      进入应用
      <BaseIcon name="arrowRight" :size="13" />
    </div>
  </article>
</template>

<style scoped>
.app-card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.app-card--clickable {
  cursor: pointer;
}

.app-card--clickable:hover {
  transform: translateY(-2px);
  box-shadow: var(--sh-2);
  border-color: var(--sand-2);
}

.app-card--clickable:active {
  transform: translateY(1px);
}

.app-status {
  position: absolute;
  top: 16px;
  right: 16px;
  height: 21px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 10px;
  line-height: 21px;
  white-space: nowrap;
}

.app-status--mounted {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.app-card__top {
  display: flex;
  align-items: center;
  gap: 13px;
  padding-right: 64px;
}

.app-icon {
  width: 46px;
  height: 46px;
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent-d);
  overflow: hidden;
}

.app-icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.app-card__ident {
  min-width: 0;
}

.app-type {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: var(--ink-3);
  text-transform: uppercase;
}

.app-name {
  margin-top: 2px;
  font-size: 15px;
  font-weight: 500;
  color: var(--ink);
  line-height: 1.4;
}

.app-desc {
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-2);
  display: -webkit-box;
  -webkit-line-clamp: 4;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.app-meta {
  font-size: 11px;
  color: var(--ink-3);
  display: flex;
  gap: 5px;
  flex-wrap: wrap;
}

.app-offline {
  font-size: 11.5px;
  color: var(--warn-text);
  background: var(--gold-soft);
  border-radius: 8px;
  padding: 7px 10px;
}

.app-go {
  margin-top: auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--accent-d);
}

@media (max-width: 700px) {
  .app-card {
    padding: 18px;
  }

  .app-card__top {
    padding-right: 56px;
  }

  .app-go {
    min-height: 44px;
    align-items: center;
  }
}
</style>
