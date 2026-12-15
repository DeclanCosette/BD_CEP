<script setup lang="ts">
import BaseCard from '@/components/base/BaseCard.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import SearchRow from './SearchRow.vue';
import type { SearchGroup } from '../types';

withDefaults(
  defineProps<{
    group: SearchGroup;
    loadingMore?: boolean;
    showMore?: boolean;
    moreLabel?: string;
  }>(),
  { loadingMore: false, showMore: false, moreLabel: '加载更多' },
);

const emit = defineEmits<{ more: [] }>();
</script>

<template>
  <section class="group">
    <header class="group__head">
      <h2 class="group__title">{{ group.label }}</h2>
      <span class="group__count">{{ group.total }} 条</span>
    </header>
    <BaseCard>
      <div class="list">
        <SearchRow v-for="item in group.items" :key="item.uid" :item="item" />
      </div>
      <div v-if="showMore" class="group__more">
        <BaseButton variant="ghost" size="sm" :loading="loadingMore" @click="emit('more')">
          {{ moreLabel }}
        </BaseButton>
      </div>
    </BaseCard>
  </section>
</template>

<style scoped>
.group {
  margin-bottom: 22px;
}

.group__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 10px;
}

.group__title {
  display: flex;
  align-items: center;
  gap: 9px;
  font-family: var(--font);
  font-size: 16px;
  font-weight: 600;
}

.group__title::before {
  content: '';
  width: 3px;
  height: 14px;
  border-radius: 2px;
  background: var(--accent);
}

.group__count {
  font-size: 12px;
  color: var(--ink-3);
}

.group__more {
  display: flex;
  justify-content: center;
  padding: 12px 16px;
  border-top: 1px solid var(--line-soft);
}
</style>
