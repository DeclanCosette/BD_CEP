<script setup lang="ts">
import { computed } from 'vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';

interface HonorTabItem {
  code: string;
  label: string;
  status?: string;
}

const props = withDefaults(
  defineProps<{
    items: HonorTabItem[];
    activeCode: string;
    loading?: boolean;
  }>(),
  { loading: false },
);

const emit = defineEmits<{ select: [code: string] }>();

const tabs = computed<HonorTabItem[]>(() => [
  ...props.items.filter((item) => item.code !== 'active_ranking'),
  { code: 'active_ranking', label: '活跃排行' },
]);
</script>

<template>
  <div class="honor-tabs" role="tablist" aria-label="评选期">
    <template v-if="loading && items.length === 0">
      <span v-for="i in 3" :key="i" class="honor-tabs__skeleton">
        <BaseSkeleton width="72px" height="30px" rounded="999px" />
      </span>
    </template>

    <button
      v-for="tab in tabs"
      :key="tab.code"
      type="button"
      role="tab"
      class="honor-tab"
      :class="{ 'is-active': tab.code === activeCode }"
      :aria-selected="tab.code === activeCode"
      @click="emit('select', tab.code)"
    >
      {{ tab.label }}
      <span v-if="tab.status === 'open'" class="honor-tabs__dot" aria-hidden="true" />
    </button>
  </div>
</template>

<style scoped>
.honor-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  margin-bottom: 18px;
  overflow-x: auto;
  padding-bottom: 2px;
  scrollbar-width: none;
}

.honor-tabs::-webkit-scrollbar {
  display: none;
}

.honor-tab {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: transparent;
  color: var(--ink-2);
  font-size: 12.5px;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease;
}

.honor-tab:hover {
  background: var(--sand);
  color: var(--ink);
}

.honor-tab.is-active {
  background: var(--ink);
  color: #FBF7F1;
}

.honor-tabs__dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 50%;
  background: var(--olive);
}

.honor-tab.is-active .honor-tabs__dot {
  background: var(--gold-soft);
}

.honor-tabs__skeleton {
  display: inline-flex;
  flex: 0 0 auto;
}

@media (max-width: 700px) {
  .honor-tabs {
    mask-image: linear-gradient(90deg, transparent, #000 10px, #000 calc(100% - 10px), transparent);
  }
}
</style>
