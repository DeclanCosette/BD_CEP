<script setup lang="ts">
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import type { HotItem } from '../types';

withDefaults(
  defineProps<{
    query?: string;
    hot?: HotItem[];
  }>(),
  { query: '', hot: () => [] },
);

const emit = defineEmits<{ pick: [keyword: string]; ask: [] }>();
</script>

<template>
  <div class="search-empty">
    <BaseEmpty
      :icon="query ? 'search' : 'sparkles'"
      :title="query ? `没有找到「${query}」` : '输入关键词，开始探索'"
      :desc="query ? '换个说法试试，或者去「不懂就问」发个问题。' : '搜索新闻、帖子、知识、问答、资源与视频。'"
    >
      <button v-if="query" class="btn btn--soft btn--sm" type="button" @click="emit('ask')">
        去提问
      </button>
    </BaseEmpty>

    <div v-if="hot.length" class="search-empty__hot">
      <p class="search-empty__label">大家都在搜</p>
      <div class="search-empty__tags">
        <BaseChip v-for="item in hot" :key="item.keyword" class="search-empty__chip" @click="emit('pick', item.keyword)">
          {{ item.keyword }}
        </BaseChip>
      </div>
    </div>
  </div>
</template>

<style scoped>
.search-empty__hot {
  margin-top: 6px;
  padding-top: 20px;
  border-top: 1px solid var(--line-soft);
  text-align: center;
}

.search-empty__label {
  font-size: 12px;
  color: var(--ink-3);
  margin-bottom: 12px;
}

.search-empty__tags {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.search-empty__chip {
  cursor: pointer;
  transition: background 0.16s ease, color 0.16s ease;
}

.search-empty__chip:hover {
  background: var(--sand-2);
  color: var(--ink);
}
</style>
