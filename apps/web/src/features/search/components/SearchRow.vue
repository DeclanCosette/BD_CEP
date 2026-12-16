<script setup lang="ts">
import BaseIcon from '@/components/base/BaseIcon.vue';
import HighlightText from './HighlightText.vue';
import { formatDate } from '@/lib/date';
import type { SearchItem } from '../types';
import { TYPE_LABELS } from '../types';

defineProps<{ item: SearchItem }>();
</script>

<template>
  <router-link :to="item.route" class="result">
    <div class="result__body">
      <div class="result__top">
        <span class="result__pill" :class="item.type === 'forum' ? 'result__pill--olive' : ''">
          {{ TYPE_LABELS[item.type] }}
        </span>
        <span class="result__title">
          <HighlightText :text="item.title" :offsets="item.highlights?.title ?? []" />
        </span>
      </div>
      <p v-if="item.snippet" class="result__snippet">
        <HighlightText :text="item.snippet" :offsets="item.highlights?.snippet ?? []" />
      </p>
      <p v-else-if="item.summary" class="result__summary">{{ item.summary }}</p>
      <p class="result__meta">
        <span v-if="item.author?.name">{{ item.author.name }}</span>
        <span v-if="item.author?.name && item.publishedAt" class="result__dot" />
        <span v-if="item.publishedAt">{{ formatDate(item.publishedAt) }}</span>
        <span v-if="item.category" class="result__dot" />
        <span v-if="item.category">{{ item.category }}</span>
      </p>
    </div>
    <BaseIcon name="chevronRight" :size="16" class="result__arrow" />
  </router-link>
</template>

<style scoped>
.result {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 13px 16px;
  border-bottom: 1px solid var(--line-soft);
  transition: background 0.16s ease;
}

.result:last-child {
  border-bottom: 0;
}

.result:hover {
  background: var(--bg);
}

.result:active {
  background: var(--sand);
}

.result__body {
  flex: 1;
  min-width: 0;
}

.result__top {
  display: flex;
  align-items: baseline;
  gap: 8px;
  min-width: 0;
}

.result__pill {
  flex: 0 0 auto;
  height: 21px;
  padding: 0 7px;
  border-radius: 6px;
  background: var(--sand);
  color: var(--ink-3);
  font-size: 11px;
  line-height: 21px;
  white-space: nowrap;
}

.result__pill--olive {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.result__title {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ink);
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.result:hover .result__title {
  color: var(--accent-d);
}

.result__snippet,
.result__summary {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink-2);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.result__summary {
  color: var(--ink-3);
}

.result__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-top: 5px;
  font-size: 12px;
  color: var(--ink-3);
}

.result__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--sand-3);
}

.result__arrow {
  flex: 0 0 auto;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .result {
    align-items: flex-start;
    padding: 14px 4px;
  }

  .result__arrow {
    display: none;
  }
}
</style>
