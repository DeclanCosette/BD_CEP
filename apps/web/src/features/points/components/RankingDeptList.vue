<script setup lang="ts">
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import type { PointsDeptRankingEntry } from '../api';

withDefaults(
  defineProps<{
    entries: PointsDeptRankingEntry[];
    loading?: boolean;
    emptyTitle?: string;
    emptyDesc?: string;
  }>(),
  {
    loading: false,
    emptyTitle: '暂无满足展示条件的部门',
    emptyDesc: '部门人均分仅在在职人数 ≥5 时展示。',
  },
);

function avgText(entry: PointsDeptRankingEntry): string {
  const value = Number(entry.avgPoints);
  return Number.isFinite(value) ? value.toFixed(1) : '—';
}
</script>

<template>
  <section class="rank-dept" aria-label="部门榜">
    <div v-if="loading" class="dept-list" aria-hidden="true">
      <div v-for="i in 5" :key="i" class="dept-row dept-row--skeleton">
        <BaseSkeleton width="18px" height="14px" />
        <BaseSkeleton height="14px" />
        <BaseSkeleton width="30px" height="12px" />
        <BaseSkeleton width="34px" height="14px" />
      </div>
    </div>

    <BaseEmpty
      v-else-if="entries.length === 0"
      :title="emptyTitle"
      :desc="emptyDesc"
      icon="users"
    />

    <ol v-else class="dept-list" aria-label="部门榜">
      <li v-for="entry in entries" :key="entry.deptId || entry.dept" class="dept-row">
        <span class="dept-row__rank">{{ entry.rank }}</span>
        <span class="dept-row__name">{{ entry.dept }}</span>
        <span v-if="entry.headcount > 1" class="dept-row__count">{{ entry.headcount }} 人</span>
        <span class="dept-row__avg">{{ avgText(entry) }}</span>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.dept-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dept-row {
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr) auto 40px;
  align-items: center;
  gap: 10px;
  padding: 7px 4px;
  border-bottom: 1px solid var(--line-soft);
  border-radius: 8px;
  transition: background 0.16s ease;
}

.dept-row:last-child {
  border-bottom: 0;
}

.dept-row:hover {
  background: var(--bg);
}

.dept-row__rank {
  font-family: var(--font);
  font-size: 12px;
  color: var(--ink-3);
  text-align: center;
}

.dept-row__name {
  overflow: hidden;
  font-size: 12.5px;
  color: var(--ink);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.dept-row__count {
  grid-column: 3;
  font-size: 11px;
  color: var(--ink-3);
  text-align: right;
  white-space: nowrap;
}

.dept-row__avg {
  grid-column: 4;
  font-family: var(--font);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--accent-d);
  text-align: right;
  white-space: nowrap;
}

.dept-row--skeleton {
  pointer-events: none;
}

@media (max-width: 700px) {
  .dept-row {
    grid-template-columns: 20px minmax(0, 1fr) auto 42px;
    gap: 8px;
  }
}
</style>
