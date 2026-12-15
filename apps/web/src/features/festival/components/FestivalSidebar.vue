<script setup lang="ts">
import type { FestivalPastItem, FestivalYearItem } from '../types';
import { countdownLabel, festivalDateParts, festivalMark } from '../date';

withDefaults(
  defineProps<{
    yearList: FestivalYearItem[];
    past: FestivalPastItem[];
    activeId?: string | null;
  }>(),
  { activeId: null },
);

const emit = defineEmits<{ select: [id: string] }>();
</script>

<template>
  <aside class="fes-aside">
    <section v-if="yearList.length" class="side-card">
      <h3 class="side-card__title">今年节日</h3>
      <ul class="fes-year-list">
        <li v-for="item in yearList" :key="item.id">
          <button
            type="button"
            class="fes-item"
            :class="{ 'is-current': item.id === activeId }"
            @click="item.id && emit('select', item.id)"
          >
            <span class="fes-item__icon">{{ festivalMark(item.icon, item.name) }}</span>
            <span class="fes-item__body">
              <span class="fes-item__name">{{ item.name }}</span>
              <span class="fes-item__date">
                {{ festivalDateParts(item.date).monthDay }}
                <template v-if="item.status === 'ended'">· 已过</template>
                <template v-else>· {{ countdownLabel(item.daysLeft, item.status) }}</template>
              </span>
            </span>
          </button>
        </li>
      </ul>
    </section>

    <section v-if="past.length" class="side-card">
      <h3 class="side-card__title">往年回顾</h3>
      <ul class="fes-past-list">
        <li v-for="item in past" :key="item.id">
          <RouterLink :to="item.url || '/festival'" class="fes-past">
            <span class="fes-past__badge">{{ item.type === 'video' ? '视频' : '相册' }}</span>
            <span class="fes-past__title">{{ item.title }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>
  </aside>
</template>

<style scoped>
.fes-aside {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fes-year-list,
.fes-past-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.fes-item {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  padding: 8px 9px;
  border-radius: 9px;
  text-align: left;
  transition: background 0.16s ease;
}

.fes-item:hover {
  background: var(--sand);
}

.fes-item.is-current {
  background: var(--accent-soft);
}

.fes-item__icon {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  background: var(--sand);
  color: var(--accent-d);
  font-family: var(--serif);
  font-size: 14px;
  flex: 0 0 auto;
}

.fes-item.is-current .fes-item__icon {
  background: rgba(255, 255, 255, 0.7);
}

.fes-item__body {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.fes-item__name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.fes-item__date {
  font-size: 11px;
  color: var(--ink-3);
}

.fes-past {
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 8px 4px;
  border-radius: 8px;
  font-size: 13px;
  color: var(--ink-2);
}

.fes-past:hover {
  background: var(--sand);
  color: var(--accent-d);
}

.fes-past__badge {
  font-size: 10.5px;
  padding: 2px 7px;
  border-radius: 999px;
  background: var(--sand);
  color: var(--ink-3);
  flex: 0 0 auto;
}

.fes-past__title {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
</style>
