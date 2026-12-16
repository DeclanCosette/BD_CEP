<script setup lang="ts">
import type { HomeTodayItem } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { todayRoute } from '../routes';

defineProps<{ items: HomeTodayItem[] }>();
</script>

<template>
  <div v-if="items.length" class="today-bar">
    <span class="today-label">今日</span>
    <template v-for="(item, index) in items.slice(0, 3)" :key="item.key">
      <span v-if="index > 0" class="today-sep" />
      <router-link class="today-item" :to="todayRoute(item.key)">
        <span class="today-ico"><BaseIcon :name="item.icon" :size="17" /></span>
        <span class="today-b">
          <b>{{ item.title }}</b>
          <i>{{ item.desc }}</i>
        </span>
      </router-link>
    </template>
  </div>
</template>

<style scoped>
.today-bar {
  display: flex;
  align-items: center;
  gap: 4px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  padding: 8px 14px 8px 12px;
  margin: 16px 0 4px;
  box-shadow: var(--sh-1);
}

.today-label {
  flex: 0 0 auto;
  font-size: 10.5px;
  letter-spacing: 0.12em;
  color: var(--accent-d);
  background: var(--accent-soft);
  border-radius: 999px;
  padding: 3px 9px;
  margin-right: 6px;
}

.today-item {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 4px 6px;
  border-radius: 9px;
  transition: background 0.15s;
}

.today-item:hover {
  background: var(--bg);
}

.today-ico {
  color: var(--accent);
  display: flex;
  flex: 0 0 auto;
}

.today-b {
  display: flex;
  flex-direction: column;
  line-height: 1.35;
  min-width: 0;
}

.today-b b {
  font-size: 12.5px;
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.today-b i {
  font-style: normal;
  font-size: 11px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.today-sep {
  flex: 0 0 1px;
  width: 1px;
  height: 22px;
  background: var(--line-soft);
}

@media (max-width: 1180px) {
  .today-item {
    padding: 4px;
  }

  .today-b i {
    display: none;
  }
}

@media (max-width: 700px) {
  .today-bar {
    flex-wrap: wrap;
    gap: 2px;
    padding: 10px 12px;
  }

  .today-label {
    width: auto;
    align-self: flex-start;
    margin: 0 0 6px;
  }

  .today-item {
    flex: 1 1 100%;
  }

  .today-sep {
    display: none;
  }

  .today-b i {
    display: block;
  }
}
</style>
