<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  listDocCategories,
  listDocs,
  type DocCategory,
  type DocSort,
  type DocSummary,
} from '../api';

const router = useRouter();
const { can } = usePermission();
const toast = useToast();

const SORTS: Array<{ key: DocSort; label: string }> = [
  { key: 'updated', label: '最近更新' },
  { key: 'popular', label: '最多阅读' },
  { key: 'title', label: '按标题' },
];

const keyword = ref('');
const appliedQuery = ref('');
const category = ref('');
const sort = ref<DocSort>('updated');
const categories = ref<DocCategory[]>([]);

function fetchPage(cursor?: string) {
  return listDocs({
    q: appliedQuery.value || undefined,
    category: category.value || undefined,
    sort: sort.value,
    scope: 'all',
    cursor,
    limit: 20,
  });
}

const list = useInfiniteList<DocSummary>(fetchPage, { immediate: false });

async function load(reset = true) {
  if (reset) await list.reload();
  else await list.loadMore();
}

async function loadCategories() {
  try {
    const result = await listDocCategories();
    categories.value = result.items;
  } catch {
    categories.value = [];
  }
}

let searchTimer: number | undefined;
watch(keyword, () => {
  window.clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => {
    const next = keyword.value.trim();
    if (next === appliedQuery.value) return;
    appliedQuery.value = next;
    void load(true);
  }, 320);
});

watch([category, sort], () => void load(true), { immediate: true });

void loadCategories();

onBeforeUnmount(() => window.clearTimeout(searchTimer));

function pickCategory(next: string) {
  category.value = category.value === next ? '' : next;
}

function clearFilters() {
  keyword.value = '';
  appliedQuery.value = '';
  category.value = '';
  sort.value = 'updated';
  void load(true);
}

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

const totalHint = computed(() => {
  if (appliedQuery.value || category.value) return '当前筛选下的文档';
  return '沉淀下来的流程、经验与共识';
});

function openDoc(id: string) {
  void router.push(`/docs/${id}`);
}

function openNew() {
  void router.push('/docs/new');
}

function copyLink(id: string) {
  const url = `${window.location.origin}/docs/${id}`;
  void navigator.clipboard
    ?.writeText(url)
    .then(() => toast.success('链接已复制'))
    .catch(() => toast.error('复制失败'));
}
</script>

<template>
  <div class="docs-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">知识库 · 文档</p>
        <h1 class="page-title">知识库</h1>
        <p class="page-desc">{{ totalHint }}，写下来，让下一个人少走弯路。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="can('docs.create')" variant="primary" @click="openNew">
          <BaseIcon name="plus" :size="16" />
          写文档
        </BaseButton>
      </div>
    </header>

    <div class="docs-toolbar">
      <div class="docs-search">
        <BaseInput
          v-model="keyword"
          placeholder="搜索标题或摘要"
          inputmode="search"
          aria-label="搜索文档"
        />
      </div>
      <div class="docs-sorts" role="tablist" aria-label="排序方式">
        <button
          v-for="item in SORTS"
          :key="item.key"
          type="button"
          class="docs-sort"
          :class="{ 'is-active': sort === item.key }"
          role="tab"
          :aria-selected="sort === item.key"
          @click="sort = item.key"
        >
          {{ item.label }}
        </button>
      </div>
    </div>

    <div v-if="categories.length" class="docs-chips" role="group" aria-label="文档分类">
      <button
        type="button"
        class="docs-chip"
        :class="{ 'is-active': !category }"
        @click="category = ''"
      >
        全部
      </button>
      <button
        v-for="item in categories"
        :key="item.category"
        type="button"
        class="docs-chip"
        :class="{ 'is-active': category === item.category }"
        @click="pickCategory(item.category)"
      >
        {{ item.category }}
        <span class="docs-chip__count">{{ item.count }}</span>
      </button>
    </div>

    <div v-if="list.error.value" class="card docs-error" role="alert">
      <p>{{ errorText(list.error.value) }}</p>
      <BaseButton size="sm" @click="load(true)">重试</BaseButton>
    </div>

    <div v-else-if="list.loading.value" class="docs-list">
      <div v-for="i in 5" :key="i" class="docs-row docs-row--skeleton">
        <div class="docs-row__body">
          <BaseSkeleton width="46%" height="15px" />
          <BaseSkeleton width="76%" height="12px" />
          <BaseSkeleton width="30%" height="11px" />
        </div>
      </div>
    </div>

    <div v-else-if="list.items.value.length === 0" class="card">
      <BaseEmpty
        title="这里还没有文档"
        :desc="appliedQuery || category ? '换个关键词或分类试试。' : '写下第一篇，把经验留给后来的人。'"
        icon="docs"
      >
        <BaseButton
          v-if="can('docs.create') && !appliedQuery && !category"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="openNew"
        >
          写第一篇文档
        </BaseButton>
        <BaseButton
          v-else-if="appliedQuery || category"
          size="sm"
          variant="ghost"
          style="margin-top: 6px"
          @click="clearFilters"
        >
          清除筛选
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else class="docs-list">
      <article
        v-for="doc in list.items.value"
        :key="doc.id"
        class="docs-row"
        tabindex="0"
        role="link"
        @click="openDoc(doc.id)"
        @keydown.enter="openDoc(doc.id)"
      >
        <span class="docs-row__icon">
          <BaseIcon name="docs" :size="18" />
        </span>
        <div class="docs-row__body">
          <p class="docs-row__title">{{ doc.title }}</p>
          <p class="docs-row__excerpt">{{ doc.excerpt || doc.summary || '暂无摘要' }}</p>
          <div class="docs-row__meta">
            <span class="docs-row__cat">{{ doc.category }}</span>
            <span>{{ doc.author.name }}</span>
            <span v-if="doc.author.dept" class="muted">{{ doc.author.dept }}</span>
            <span class="muted">{{ relativeTime(doc.createdAt) }}</span>
          </div>
        </div>
        <div class="docs-row__aside">
          <span class="docs-row__views">
            <BaseIcon name="eye" :size="13" />
            {{ formatNumber(doc.viewCount) }}
          </span>
          <button
            type="button"
            class="docs-row__copy"
            aria-label="复制链接"
            @click.stop="copyLink(doc.id)"
          >
            <BaseIcon name="copy" :size="14" />
          </button>
        </div>
      </article>

      <div v-if="list.hasMore.value" class="docs-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="load(false)">
          加载更多
        </BaseButton>
      </div>
    </div>
  </div>
</template>

<style scoped>
.docs-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.docs-search {
  flex: 1 1 260px;
  max-width: 420px;
}

.docs-sorts {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
}

.docs-sort {
  height: 28px;
  padding: 0 13px;
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--ink-2);
  background: transparent;
}

.docs-sort:hover {
  color: var(--ink);
}

.docs-sort.is-active {
  background: var(--sand);
  color: var(--ink);
  font-weight: 500;
}

.docs-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.docs-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
}

.docs-chip:hover {
  border-color: var(--sand-3);
}

.docs-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.docs-chip__count {
  font-size: 11px;
  opacity: 0.7;
}

.docs-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.docs-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.docs-row:hover,
.docs-row:focus-visible {
  border-color: #E0CDB9;
  box-shadow: var(--sh-2);
  outline: none;
}

.docs-row--skeleton {
  pointer-events: none;
}

.docs-row__icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  background: var(--sand);
  color: var(--accent);
}

.docs-row__body {
  flex: 1;
  min-width: 0;
}

.docs-row__title {
  font-family: var(--serif);
  font-size: 16px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--ink);
}

.docs-row__excerpt {
  margin-top: 4px;
  font-size: 12.5px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.docs-row__meta {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 9px;
  font-size: 12px;
  color: var(--ink-2);
}

.docs-row__cat {
  display: inline-flex;
  align-items: center;
  height: 20px;
  padding: 0 9px;
  border-radius: 999px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 11px;
}

.docs-row__aside {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 8px;
  flex: 0 0 auto;
}

.docs-row__views {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.docs-row__copy {
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  color: var(--ink-3);
  opacity: 0;
  transition: opacity 0.16s ease, background 0.16s ease;
}

.docs-row:hover .docs-row__copy,
.docs-row:focus-within .docs-row__copy {
  opacity: 1;
}

.docs-row__copy:hover {
  background: var(--sand);
  color: var(--ink-2);
}

.docs-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.docs-more {
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

@media (max-width: 700px) {
  .docs-row {
    padding: 13px;
  }

  .docs-row__aside {
    display: none;
  }

  .docs-sorts {
    width: 100%;
    justify-content: space-between;
  }
}
</style>
