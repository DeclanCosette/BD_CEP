<script setup lang="ts">
import type { HomeQuickItem } from '@bd/shared';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { quickRoute } from '../routes';

defineProps<{ items: HomeQuickItem[] }>();
</script>

<template>
  <div class="quick-grid">
    <router-link v-for="item in items" :key="item.key" class="quick" :to="quickRoute(item.key)">
      <span class="quick-ico"><BaseIcon :name="item.icon" :size="16" /></span>
      <span class="quick-t">{{ item.title }}</span>
      <span class="quick-d">{{ item.desc }}</span>
      <span v-if="item.badge" class="quick-badge">{{ item.badge }}</span>
    </router-link>
  </div>
</template>

<style scoped>
.quick-grid {
  display: grid;
  grid-template-columns: repeat(8, minmax(0, 1fr));
  gap: 10px;
  margin-bottom: 6px;
}

.quick {
  position: relative;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 13px;
  padding: 13px 12px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  transition: transform 0.18s, box-shadow 0.18s, border-color 0.18s;
}

.quick:hover {
  transform: translateY(-2px);
  box-shadow: var(--sh-2);
  border-color: #e2cfbb;
}

.quick-ico {
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: var(--accent-soft);
  color: var(--accent-d);
  display: grid;
  place-items: center;
  margin-bottom: 8px;
}

.quick-t {
  font-size: 12.5px;
  font-weight: 500;
}

.quick-d {
  font-size: 10.5px;
  color: var(--ink-3);
  line-height: 1.4;
}

.quick-badge {
  position: absolute;
  top: 10px;
  right: 10px;
  font-size: 10.5px;
  background: var(--accent-soft);
  color: var(--accent-d);
  border-radius: 999px;
  padding: 1px 6px;
}

@media (max-width: 1180px) {
  .quick-grid {
    grid-template-columns: repeat(4, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .quick-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .quick {
    flex-direction: row;
    align-items: center;
    gap: 9px;
    padding: 10px;
  }

  .quick-ico {
    margin-bottom: 0;
  }

  .quick-d {
    display: none;
  }
}
</style>
