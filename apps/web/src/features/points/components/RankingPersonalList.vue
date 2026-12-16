<script setup lang="ts">
import { computed } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import { formatNumber } from '@/lib/format';
import type { PointsRankingEntry } from '../api';

const props = withDefaults(
  defineProps<{
    entries: PointsRankingEntry[];
    loading?: boolean;
    emptyTitle?: string;
    emptyDesc?: string;
    myRank?: { rank: number | null; points: number; total: number } | null;
  }>(),
  {
    loading: false,
    emptyTitle: '近 90 天暂无积分记录',
    emptyDesc: '',
    myRank: null,
  },
);

const maxPoints = computed(() =>
  props.entries.reduce((max, entry) => Math.max(max, entry.points), 0),
);

function medalClass(rank: number): string {
  if (rank === 1) return 'is-gold';
  if (rank === 2) return 'is-silver';
  if (rank === 3) return 'is-bronze';
  return '';
}
</script>

<template>
  <section class="rank-personal" aria-label="个人活跃榜">
    <div v-if="loading" class="rank-list" aria-hidden="true">
      <div v-for="i in 10" :key="i" class="rank-row rank-row--skeleton">
        <BaseSkeleton width="22px" height="22px" rounded="6px" />
        <BaseSkeleton width="24px" height="24px" rounded="50%" />
        <BaseSkeleton height="14px" />
        <div class="rank-row__bar">
          <BaseSkeleton height="6px" rounded="999px" />
        </div>
        <BaseSkeleton width="28px" height="14px" />
      </div>
    </div>

    <BaseEmpty
      v-else-if="entries.length === 0"
      :title="emptyTitle"
      :desc="emptyDesc"
      icon="trophy"
    />

    <template v-else>
      <ol class="rank-list" aria-label="个人活跃榜">
        <li
          v-for="entry in entries"
          :key="entry.userId"
          class="rank-row"
          :class="{ 'is-me': entry.isMe }"
        >
          <span class="rank-row__rank" :class="medalClass(entry.rank)">{{ entry.rank }}</span>
          <BaseAvatar
            :name="entry.name"
            :src="entry.avatarUrl"
            :seed="entry.userId"
            size="xs"
          />
          <div class="rank-row__who">
            <p class="rank-row__name">
              <span class="rank-row__name-text">{{ entry.name }}</span>
              <BaseChip v-if="entry.isMe" tone="accent">我</BaseChip>
            </p>
            <p class="rank-row__dept">{{ entry.dept || '—' }}</p>
          </div>
          <div class="rank-row__bar">
            <BaseProgress
              :value="entry.points"
              :max="maxPoints || 1"
              :label="`${entry.name} 积分进度`"
            />
          </div>
          <span class="rank-row__points">{{ formatNumber(entry.points) }}</span>
        </li>
      </ol>

      <div v-if="myRank" class="rank-pin">
        <span class="rank-pin__label">我的排名</span>
        <span class="rank-pin__rank">
          {{ myRank.rank === null ? '未上榜' : `第 ${myRank.rank} 名` }}
        </span>
        <span class="rank-pin__total">共 {{ formatNumber(myRank.total) }} 人</span>
        <span class="rank-pin__points">{{ formatNumber(myRank.points) }} 分</span>
      </div>
    </template>
  </section>
</template>

<style scoped>
.rank-list {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.rank-row {
  display: grid;
  grid-template-columns: 22px 26px minmax(0, 1fr) 140px 46px;
  align-items: center;
  gap: 10px;
  padding: 8px 6px;
  border-bottom: 1px solid var(--line-soft);
  border-radius: 8px;
  transition: background 0.16s ease;
}

.rank-row:last-child {
  border-bottom: 0;
}

.rank-row:hover {
  background: var(--bg);
}

.rank-row.is-me {
  background: var(--accent-soft);
  box-shadow: inset 2px 0 0 var(--accent);
}

.rank-row__rank {
  display: grid;
  place-items: center;
  width: 22px;
  height: 22px;
  border-radius: 6px;
  background: var(--sand);
  color: var(--ink-3);
  font-family: var(--font);
  font-size: 12.5px;
  font-weight: 600;
}

.rank-row__rank.is-gold {
  background: var(--gold);
  color: var(--card);
}

.rank-row__rank.is-silver {
  background: var(--ink-3);
  color: var(--card);
}

.rank-row__rank.is-bronze {
  background: var(--accent);
  color: var(--card);
}

.rank-row__who {
  min-width: 0;
}

.rank-row__name {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--ink);
}

.rank-row__name-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-row__dept {
  margin-top: 1px;
  overflow: hidden;
  font-size: 11px;
  color: var(--ink-3);
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-row__bar {
  min-width: 0;
}

.rank-row__points {
  font-family: var(--font);
  font-size: 12.5px;
  font-weight: 600;
  color: var(--accent-d);
  text-align: right;
  white-space: nowrap;
}

.rank-row--skeleton {
  pointer-events: none;
}

.rank-row--skeleton > :last-child {
  justify-self: end;
}

.rank-pin {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 11px 14px;
  border: 1px dashed var(--accent);
  border-radius: var(--r);
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
}

.rank-pin__label {
  color: var(--ink-3);
}

.rank-pin__rank {
  font-family: var(--font);
  font-size: 15px;
  font-weight: 600;
  color: var(--accent);
}

.rank-pin__total {
  color: var(--ink-3);
}

.rank-pin__points {
  margin-left: auto;
  font-family: var(--font);
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

@media (max-width: 700px) {
  .rank-row {
    grid-template-columns: 20px 24px minmax(0, 1fr) 38px;
    gap: 8px;
    padding: 9px 4px;
  }

  .rank-row__bar {
    display: none;
  }

  .rank-pin {
    flex-wrap: wrap;
  }

  .rank-pin__points {
    margin-left: 0;
  }
}
</style>
