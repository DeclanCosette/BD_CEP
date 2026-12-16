<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  listQuestions,
  type QaFilter,
  type QaStats,
  type QuestionListResponse,
  type QuestionSummary,
} from '../api';

const route = useRoute();
const router = useRouter();
const { can, isCeo } = usePermission();

const FILTERS: Array<{ key: FilterKey; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'unsolved', label: '待解决' },
  { key: 'solved', label: '已解决' },
  { key: 'mine', label: '我的提问' },
];

type FilterKey = QaFilter | 'mine';

function normalizeFilter(value: unknown): FilterKey {
  return value === 'unsolved' || value === 'solved' || value === 'mine' ? value : 'all';
}

const filter = ref<FilterKey>(normalizeFilter(route.query.filter));
const stats = ref<QaStats | null>(null);

function fetchPage(cursor?: string): Promise<QuestionListResponse> {
  return listQuestions({
    filter: filter.value === 'mine' ? 'all' : filter.value,
    authorId: filter.value === 'mine' ? 'me' : undefined,
    cursor,
    limit: 20,
  }).then((page) => {
    if (!cursor && filter.value === 'all') stats.value = page.stats ?? null;
    return page;
  });
}

const list = useInfiniteList<QuestionSummary>(fetchPage, { immediate: false });

async function load(reset = true) {
  if (reset) await list.reload();
  else await list.loadMore();
  if (!stats.value) {
    const result = await listQuestions({ filter: 'all', limit: 1 }).catch(() => null);
    stats.value = result?.stats ?? null;
  }
}

function changeFilter(next: FilterKey) {
  if (filter.value === next) return;
  filter.value = next;
  void router.replace({
    query: { ...route.query, filter: next === 'all' ? undefined : next },
  });
}

watch(
  () => route.query.filter,
  (value) => {
    const next = normalizeFilter(value);
    if (next !== filter.value) {
      filter.value = next;
      void load(true);
    }
  },
);

watch(
  filter,
  () => void load(true),
  { immediate: true },
);

const emptyTitle = computed(() =>
  filter.value === 'all' ? '这里还没有问题' : '这个筛选下还没有问题',
);

const description = computed(() => {
  const total = stats.value?.totalQuestions ?? 0;
  const unsolved = stats.value ? total - stats.value.solvedCount : 0;
  if (!stats.value) return '问得越具体，答得越快；答完记得采纳。';
  return `${unsolved} 个问题还在等人回答。问得越具体，答得越快；答完记得采纳。`;
});

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

function openAsk() {
  void router.push('/qa/new');
}
</script>

<template>
  <div class="qa-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">问答 · 不懂就问</p>
        <h1 class="page-title">不懂就问</h1>
        <p class="page-desc">{{ description }}</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="can('qa.question.create') && !isCeo" variant="primary" @click="openAsk">
          <BaseIcon name="plus" :size="16" />
          提个问题
        </BaseButton>
      </div>
    </header>

    <section class="qa-stat" aria-label="问答统计">
      <div class="qa-stat__cell">
        <p class="qa-stat__value">{{ stats ? formatNumber(stats.totalQuestions) : '—' }}</p>
        <p class="qa-stat__label">累计问题</p>
      </div>
      <div class="qa-stat__cell">
        <p class="qa-stat__value">{{ stats ? formatNumber(stats.solvedCount) : '—' }}</p>
        <p class="qa-stat__label">已解决</p>
      </div>
      <div class="qa-stat__cell">
        <p class="qa-stat__value">{{ stats ? `${Math.round(stats.solveRate * 100)}%` : '—' }}</p>
        <p class="qa-stat__label">解决率</p>
      </div>
      <div class="qa-stat__cell">
        <p class="qa-stat__value">
          {{ stats?.avgFirstAnswerMinutes != null ? formatNumber(stats.avgFirstAnswerMinutes) : '—' }}
        </p>
        <p class="qa-stat__label">平均首次回答（分钟）</p>
      </div>
    </section>

    <div class="qa-chips" role="tablist" aria-label="问题筛选">
      <button
        v-for="item in FILTERS"
        :key="item.key"
        type="button"
        class="qa-chip"
        :class="{ 'is-active': filter === item.key }"
        role="tab"
        :aria-selected="filter === item.key"
        @click="changeFilter(item.key)"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="list.error.value" class="card qa-error" role="alert">
      <p>{{ errorText(list.error.value) }}</p>
      <BaseButton size="sm" @click="load(true)">重试</BaseButton>
    </div>

    <div v-else-if="list.loading.value" class="qa-list">
      <div v-for="i in 5" :key="i" class="qa-row qa-row--skeleton">
        <BaseSkeleton width="34px" height="34px" rounded="10px" />
        <div class="qa-row__body">
          <BaseSkeleton width="60%" height="14px" />
          <BaseSkeleton width="40%" height="12px" />
        </div>
      </div>
    </div>

    <div v-else-if="list.items.value.length === 0" class="card">
      <BaseEmpty :title="emptyTitle" icon="qa">
        <BaseButton
          v-if="filter !== 'all'"
          size="sm"
          variant="ghost"
          style="margin-top: 6px"
          @click="changeFilter('all')"
        >
          查看全部
        </BaseButton>
        <BaseButton
          v-else-if="can('qa.question.create') && !isCeo"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="openAsk"
        >
          提个问题
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else class="qa-list">
      <router-link
        v-for="question in list.items.value"
        :key="question.id"
        class="qa-row"
        :to="`/qa/${question.id}`"
      >
        <span class="qa-row__state" :class="question.solved ? 'is-solved' : 'is-open'">
          <BaseIcon :name="question.solved ? 'check' : 'qa'" :size="17" />
        </span>
        <div class="qa-row__body">
          <p class="qa-row__title">
            {{ question.title }}
            <span v-if="question.status === 'pending'" class="qa-chip qa-chip--gold">待审核</span>
            <span v-else-if="question.status === 'rejected'" class="qa-chip qa-chip--bad">已驳回</span>
          </p>
          <p class="qa-row__excerpt">{{ question.excerpt }}</p>
          <div class="qa-row__meta">
            <span>{{ question.author.name }}</span>
            <span v-if="question.author.dept" class="muted">{{ question.author.dept }}</span>
            <span class="muted">{{ relativeTime(question.createdAt) }}</span>
            <span class="qa-row__tags">
              <BaseChip v-for="tag in question.tags.slice(0, 3)" :key="tag">{{ tag }}</BaseChip>
            </span>
          </div>
        </div>
        <div class="qa-row__counts">
          <span class="qa-row__count"><strong>{{ question.answerCount }}</strong> 回答</span>
          <span class="qa-row__count"><strong>{{ formatNumber(question.viewCount) }}</strong> 浏览</span>
        </div>
      </router-link>

      <div v-if="list.hasMore.value" class="qa-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="load(false)">
          加载更多
        </BaseButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.qa-stat {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  overflow: hidden;
  margin-bottom: 18px;
}

.qa-stat__cell {
  padding: 16px 18px;
  border-left: 1px solid var(--line);
}

.qa-stat__cell:first-child {
  border-left: 0;
}

.qa-stat__value {
  font-family: var(--serif);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--accent-d);
}

.qa-stat__label {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink-3);
}

.qa-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.qa-chip {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 12.5px;
}

.qa-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.qa-chip--gold {
  height: auto;
  padding: 1px 8px;
  border: 0;
  background: var(--gold-soft);
  color: var(--warn-text);
  font-size: 11px;
  margin-left: 6px;
}

.qa-chip--bad {
  height: auto;
  padding: 1px 8px;
  border: 0;
  background: #FBEAE4;
  color: var(--bad-text);
  font-size: 11px;
  margin-left: 6px;
}

.qa-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.qa-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.qa-row:hover {
  border-color: #E0CDB9;
  box-shadow: var(--sh-2);
}

.qa-row--skeleton {
  pointer-events: none;
}

.qa-row__state {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
}

.qa-row__state.is-solved {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.qa-row__state.is-open {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.qa-row__body {
  flex: 1;
  min-width: 0;
}

.qa-row__title {
  font-size: 14.5px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--ink);
}

.qa-row__excerpt {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.qa-row__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 8px;
  font-size: 12px;
  color: var(--ink-2);
}

.qa-row__tags {
  display: inline-flex;
  gap: 5px;
  flex-wrap: wrap;
}

.qa-row__counts {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
  flex: 0 0 auto;
  font-size: 11.5px;
  color: var(--ink-3);
}

.qa-row__count strong {
  font-family: var(--serif);
  font-size: 14px;
  color: var(--ink-2);
}

.qa-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.qa-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

@media (max-width: 980px) {
  .qa-stat {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .qa-stat__cell:nth-child(3) {
    border-left: 0;
    border-top: 1px solid var(--line);
  }

  .qa-stat__cell:nth-child(4) {
    border-top: 1px solid var(--line);
  }
}

@media (max-width: 700px) {
  .qa-row {
    padding: 12px;
  }

  .qa-row__tags {
    display: none;
  }

  .qa-row__counts {
    flex-direction: row;
    gap: 10px;
  }
}
</style>
