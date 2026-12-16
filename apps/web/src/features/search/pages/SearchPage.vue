<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { useToast } from '@/composables/useToast';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import SearchBox from '../components/SearchBox.vue';
import SearchGroup from '../components/SearchGroup.vue';
import SearchEmpty from '../components/SearchEmpty.vue';
import { fetchHot, fetchSearch } from '../api';
import type { HotItem, SearchGroup as SearchGroupType, SearchResponse, SearchType } from '../types';
import { SEARCH_TYPES, isSearchType } from '../types';

const route = useRoute();
const router = useRouter();
const toast = useToast();

const queryText = ref('');
const activeType = ref<SearchType>('all');
const result = ref<SearchResponse | null>(null);
const hot = ref<HotItem[]>([]);
const loading = ref(false);
const loadingMore = ref(false);
const error = ref('');
const extraGroups = ref<Record<string, SearchGroupType>>({});
let requestId = 0;
let controller: AbortController | null = null;

const hasQuery = computed(() => queryText.value.trim().length > 0);
const groups = computed<SearchGroupType[]>(() => {
  if (!result.value) return [];
  return result.value.groups.map((group) => extraGroups.value[group.type] ?? group);
});
const total = computed(() => result.value?.total ?? 0);
const isEmpty = computed(
  () => hasQuery.value && !loading.value && !error.value && total.value === 0,
);
const typeItems = computed(() => {
  const counts = new Map<string, number>();
  for (const group of result.value?.groups ?? []) counts.set(group.type, group.total);
  const showCounts = !!result.value && activeType.value === 'all';
  return SEARCH_TYPES.map((item) => ({
    key: item.key,
    label: item.label,
    count: showCounts
      ? item.key === 'all'
        ? total.value
        : counts.get(item.key) ?? 0
      : undefined,
  }));
});
const showTypeTabs = computed(() => hasQuery.value);

function readRoute(): void {
  const q = typeof route.query.q === 'string' ? route.query.q : '';
  const type = route.query.type;
  queryText.value = q;
  activeType.value = isSearchType(type) ? type : 'all';
}

async function runSearch(): Promise<void> {
  const q = queryText.value.trim();
  if (!q) {
    result.value = null;
    return;
  }
  controller?.abort();
  controller = new AbortController();
  const token = ++requestId;
  loading.value = true;
  error.value = '';
  extraGroups.value = {};
  try {
    const res = await fetchSearch(q, activeType.value, undefined, undefined, controller.signal);
    if (token !== requestId) return;
    result.value = res;
  } catch (e) {
    if (token !== requestId) return;
    result.value = null;
    error.value = e instanceof ApiError ? e.message : '搜索失败，请稍后重试';
    toast.error(error.value);
  } finally {
    if (token === requestId) loading.value = false;
  }
}

async function loadMore(group: SearchGroupType): Promise<void> {
  const cursor = group.nextCursor;
  if (!cursor) return;
  loadingMore.value = true;
  try {
    const res = await fetchSearch(queryText.value.trim(), group.type, cursor);
    const merged = res.groups[0];
    if (!merged) return;
    const current = extraGroups.value[group.type] ?? group;
    extraGroups.value = {
      ...extraGroups.value,
      [group.type]: {
        ...merged,
        items: [...current.items, ...merged.items],
        total: merged.total || current.total,
      },
    };
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '加载更多失败');
  } finally {
    loadingMore.value = false;
  }
}

function submitSearch(text: string): void {
  const q = text.trim();
  if (!q) {
    toast.warn('请输入关键词');
    return;
  }
  const routeQ = typeof route.query.q === 'string' ? route.query.q : '';
  const routeType = isSearchType(route.query.type) ? route.query.type : 'all';
  if (routeQ === q && routeType === activeType.value) {
    void runSearch();
    return;
  }
  void router.push({
    path: '/search',
    query: { q, ...(activeType.value !== 'all' ? { type: activeType.value } : {}) },
  });
}

function changeType(type: string): void {
  if (!isSearchType(type) || type === activeType.value) return;
  activeType.value = type;
  void router.push({
    path: '/search',
    query: { q: queryText.value.trim(), ...(type !== 'all' ? { type } : {}) },
  });
}

function pickKeyword(keyword: string): void {
  submitSearch(keyword);
}

function goAsk(): void {
  void router.push('/qa/new');
}

async function loadHot(): Promise<void> {
  try {
    const res = await fetchHot(10);
    hot.value = res.items;
  } catch {
    hot.value = [];
  }
}

watch(
  () => [route.query.q, route.query.type],
  () => {
    readRoute();
    if (hasQuery.value) void runSearch();
    else result.value = null;
  },
  { immediate: true },
);

void loadHot();
</script>

<template>
  <div class="search-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">全站搜索</p>
        <h1 class="page-title">搜索</h1>
        <p v-if="hasQuery && result" class="page-desc">
          “{{ result.query }}” · {{ total }} 条结果
        </p>
        <p v-else class="page-desc">输入关键词，搜索新闻、帖子、知识、问答、资源与视频。</p>
      </div>
    </header>

    <div class="search-page__box">
      <SearchBox v-model="queryText" autofocus @submit="submitSearch" />
    </div>

    <div v-if="result?.degraded" class="search-page__degraded" role="status">
      搜索降级中，已使用基础搜索，结果可能不完整。
    </div>

    <div v-if="showTypeTabs" class="search-page__tabs" role="tablist" aria-label="搜索类型">
      <button
        v-for="item in typeItems"
        :key="item.key"
        type="button"
        role="tab"
        class="search-page__chip"
        :class="{ 'is-active': activeType === item.key }"
        :aria-selected="activeType === item.key"
        @click="changeType(item.key)"
      >
        {{ item.label }}
        <span v-if="item.count !== undefined" class="search-page__chip-count">{{ item.count }}</span>
      </button>
    </div>

    <div v-if="loading" class="search-page__skeleton">
      <div v-for="i in 3" :key="i" class="search-page__skeleton-group">
        <BaseSkeleton width="96px" height="16px" />
        <div class="card search-page__skeleton-card">
          <BaseSkeleton v-for="j in 3" :key="j" width="100%" height="16px" />
        </div>
      </div>
    </div>

    <template v-else-if="hasQuery && error">
      <div class="card card--pad">
        <BaseEmpty icon="info" title="搜索暂时不可用" :desc="error">
          <button class="btn btn--ghost btn--sm" type="button" @click="runSearch">重试</button>
        </BaseEmpty>
      </div>
    </template>

    <template v-else-if="hasQuery">
      <SearchGroup
        v-for="group in groups"
        :key="group.type"
        :group="group"
        :show-more="activeType !== 'all' && !!group.nextCursor"
        @more="loadMore(group)"
      />
      <SearchEmpty v-if="isEmpty" :query="result?.query ?? queryText" :hot="hot" @pick="pickKeyword" @ask="goAsk" />
    </template>

    <template v-else>
      <SearchEmpty :hot="hot" @pick="pickKeyword" />
    </template>
  </div>
</template>

<style scoped>
.search-page__box {
  margin-bottom: 18px;
}

.search-page__degraded {
  margin-bottom: 14px;
  padding: 9px 14px;
  border-radius: 10px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 12.5px;
}

.search-page__tabs {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 22px;
}

.search-page__chip {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.search-page__chip:hover {
  background: var(--sand);
  color: var(--ink);
}

.search-page__chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #fbf7f1;
}

.search-page__chip-count {
  margin-left: 5px;
  font-size: 11px;
  opacity: 0.7;
}

.search-page__skeleton {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.search-page__skeleton-group {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.search-page__skeleton-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 16px;
}

@media (max-width: 700px) {
  .search-page__tabs {
    flex-wrap: nowrap;
    overflow-x: auto;
    margin-left: -18px;
    margin-right: -18px;
    padding: 0 18px 4px;
  }
}
</style>
