<script setup lang="ts">
import { computed } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { AiCitation } from '../api';

const props = defineProps<{ citation: AiCitation }>();
const emit = defineEmits<{ open: [citation: AiCitation] }>();

const SOURCE_LABELS: Record<string, string> = {
  docs: '知识库',
  news: '新闻',
  qa: '问答',
  activity: '活动',
  care: '关怀',
  app: '应用',
};

const label = computed(() => SOURCE_LABELS[props.citation.sourceType] ?? '来源');
const title = computed(() => props.citation.title || '未命名来源');
</script>

<template>
  <button type="button" class="ai-src" :title="title" @click="emit('open', citation)">
    <BaseIcon name="book" :size="12" />
    <span class="ai-src__type">{{ label }}</span>
    <span class="ai-src__title">{{ title }}</span>
    <span v-if="citation.status === 'unverified'" class="ai-src__badge">未复核</span>
  </button>
</template>

<style scoped>
.ai-src {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  max-width: 100%;
  padding: 4px 9px;
  border-radius: 7px;
  background: var(--accent-soft, #f7ece6);
  color: var(--accent-d, #9c4f30);
  font-size: 11.5px;
  line-height: 1.4;
  text-align: left;
  transition: background 0.16s ease;
}

.ai-src:hover {
  background: var(--sand);
}

.ai-src:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 1px;
}

.ai-src__type {
  flex: 0 0 auto;
  opacity: 0.75;
}

.ai-src__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 220px;
  text-decoration: underline;
  text-decoration-color: transparent;
  text-underline-offset: 2px;
}

.ai-src:hover .ai-src__title {
  text-decoration-color: currentColor;
}

.ai-src__badge {
  flex: 0 0 auto;
  padding: 0 4px;
  border-radius: 4px;
  background: var(--gold-soft, #f6eddc);
  color: var(--gold, #b4873f);
  font-size: 10px;
}
</style>
