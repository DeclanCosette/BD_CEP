<script setup lang="ts">
import { computed } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import type { LeaderboardEntry } from '../api';

const props = withDefaults(
  defineProps<{
    items: LeaderboardEntry[];
    loading?: boolean;
    total?: number;
  }>(),
  { loading: false, total: 0 },
);

const podium = computed(() => props.items.slice(0, 3));
const rest = computed(() => props.items.slice(3));

function medalClass(rank: number): string {
  return rank === 1 ? 'gold' : rank === 2 ? 'silver' : 'bronze';
}
</script>

<template>
  <div class="rank">
    <div v-if="loading" class="stack">
      <BaseSkeleton height="64px" :count="3" rounded="12px" />
    </div>
    <BaseEmpty
      v-else-if="items.length === 0"
      title="还没有人通关"
      desc="完成一次闯关，就会出现在这里。"
      icon="trophy"
    />
    <template v-else>
      <ol class="podium" aria-label="排行榜前三名">
        <li
          v-for="entry in podium"
          :key="entry.user.id"
          class="podium__item"
          :class="medalClass(entry.rank)"
        >
          <span class="podium__medal">{{ entry.rank }}</span>
          <BaseAvatar
            :name="entry.user.displayName"
            :src="entry.user.avatarUrl"
            :seed="entry.user.id"
            :size="entry.rank === 1 ? 'lg' : 'md'"
          />
          <span class="podium__name">{{ entry.user.displayName }}</span>
          <span class="podium__score">{{ entry.bestCorrect }}/6</span>
        </li>
      </ol>

      <ol v-if="rest.length" class="rank-list">
        <li v-for="entry in rest" :key="entry.user.id">
          <i>{{ entry.rank }}</i>
          <BaseAvatar
            :name="entry.user.displayName"
            :src="entry.user.avatarUrl"
            :seed="entry.user.id"
            size="xs"
          />
          <span>{{ entry.user.displayName }}</span>
          <b>{{ entry.bestCorrect }}/6</b>
        </li>
      </ol>
      <p v-if="total > items.length" class="rank__foot">共 {{ total }} 位同事完成过闯关</p>
    </template>
  </div>
</template>

<style scoped>
.rank {
  min-height: 60px;
}

.podium {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 8px;
  list-style: none;
  padding: 0;
  margin: 0 0 14px;
}

.podium__item {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 5px;
  padding: 16px 8px 12px;
  border-radius: 12px;
  background: var(--sand);
  text-align: center;
}

.podium__item.gold {
  background: linear-gradient(180deg, #fbf1dc 0%, #f6eee4 100%);
  box-shadow: inset 0 0 0 1px #ecd8b4;
}

.podium__item.silver {
  background: linear-gradient(180deg, #f4f2ee 0%, #f6eee4 100%);
}

.podium__item.bronze {
  background: linear-gradient(180deg, #f8eee4 0%, #f6eee4 100%);
}

.podium__medal {
  position: absolute;
  top: 8px;
  left: 8px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-family: var(--serif);
  font-size: 11px;
  color: #fff;
  background: var(--ink-3);
}

.gold .podium__medal {
  background: var(--gold);
}

.silver .podium__medal {
  background: #9a928a;
}

.bronze .podium__medal {
  background: #b57d55;
}

.podium__name {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.podium__score {
  font-family: var(--serif);
  font-size: 15px;
  color: var(--accent-d);
}

.rank-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.rank-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.rank-list i {
  font-style: normal;
  font-family: var(--serif);
  font-size: 12px;
  color: var(--ink-3);
  width: 16px;
  flex: 0 0 auto;
}

.rank-list span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-list b {
  font-weight: 500;
  color: var(--accent-d);
}

.rank__foot {
  margin-top: 12px;
  font-size: 11.5px;
  color: var(--ink-3);
}
</style>
