<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import { usePermission } from '@/composables/usePermission';
import { avatarStyle } from '@/lib/avatar';
import { ApiError } from '@/api/client';
import {
  CATEGORY_NAME,
  CATEGORY_OPTIONS,
  fetchCategories,
  fetchNewsList,
  type NewsSummary,
} from '../api';
import { newsDate, placeholderStyle } from '../display';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const canManage = computed(() => can('news.manage'));

const items = ref<NewsSummary[]>([]);
const headline = ref<NewsSummary | null>(null);
const nextCursor = ref<string | null>(null);
const total = ref<number | null>(null);
const counts = ref<Record<string, number>>({});
const loading = ref(false);
const loadingMore = ref(false);
const error = ref('');
let seq = 0;

const category = computed(() => {
  const value = typeof route.query.category === 'string' ? route.query.category : 'all';
  return value === 'all' || CATEGORY_OPTIONS.some((item) => item.code === value) ? value : 'all';
});
const tag = computed(() => (typeof route.query.tag === 'string' ? route.query.tag : ''));
const isSeries = computed(() => tag.value === '半岛半月谈');

const visibleItems = computed(() => items.value.filter((item) => item.id !== headline.value?.id || !!tag.value));

async function load(reset: boolean): Promise<void> {
  if (!reset && (loading.value || loadingMore.value)) return;
  if (!reset && !nextCursor.value) return;
  const mine = ++seq;
  if (reset) {
    loading.value = true;
    items.value = [];
    headline.value = null;
    nextCursor.value = null;
    total.value = null;
  } else {
    loadingMore.value = true;
  }
  error.value = '';
  try {
    const page = await fetchNewsList({
      category: category.value,
      tag: tag.value || undefined,
      cursor: reset ? undefined : nextCursor.value ?? undefined,
      limit: 10,
    });
    if (mine !== seq) return;
    if (reset) {
      items.value = page.items ?? [];
      headline.value = page.headline ?? null;
      total.value = page.total ?? null;
    } else {
      items.value = [...items.value, ...(page.items ?? [])];
    }
    nextCursor.value = page.nextCursor ?? null;
  } catch (e) {
    if (mine !== seq) return;
    error.value = e instanceof ApiError ? e.message : '列表加载失败，请稍后重试';
    if (e instanceof ApiError && e.code === 'VALIDATION_INVALID_CURSOR') {
      nextCursor.value = null;
    }
  } finally {
    if (mine === seq) {
      loading.value = false;
      loadingMore.value = false;
    }
  }
}

async function loadCounts(): Promise<void> {
  try {
    const data = await fetchCategories();
    counts.value = Object.fromEntries(data.items.map((item) => [item.code, item.count]));
    counts.value.all = data.total;
  } catch {
    counts.value = {};
  }
}

function switchCategory(code: string): void {
  const query = { ...route.query };
  if (code === 'all') delete query.category;
  else query.category = code;
  void router.replace({ path: '/news', query });
}

function openNews(id: string): void {
  void router.push({ path: `/news/${id}`, query: tag.value ? { from: tag.value } : undefined });
}

function coverOf(item: NewsSummary): string | null {
  return item.coverUrl ?? null;
}

/** 原型 `.av` 展示姓名首字。 */
function avatarLetter(name?: string | null): string {
  const text = (name ?? '').trim();
  return text ? text.slice(0, 1) : '·';
}

onMounted(() => {
  void load(true);
  void loadCounts();
});

watch(
  () => [route.query.category, route.query.tag],
  () => {
    void load(true);
    void loadCounts();
  },
);
</script>

<template>
  <div class="news-page">
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">{{ isSeries ? '半岛半月谈' : '新闻动态' }}</h1>
        <p class="page-desc">
          {{ isSeries ? '两周一期的部门新闻简报，记录半岛的日常与远方。' : '公司要闻、通知公告、文化活动与行业观察。两周一期的《半岛半月谈》也在这里。' }}
        </p>
      </div>
      <div class="page-head__actions">
        <router-link class="btn btn--ghost" to="/apps"><BaseIcon name="grid" :size="16" />内容应用</router-link>
        <router-link v-if="canManage" class="btn btn--ghost" to="/news/manage">
          <BaseIcon name="edit" :size="16" />管理
        </router-link>
      </div>
    </header>

    <article
      v-if="headline && !tag && category === 'all'"
      class="feature card"
      role="link"
      tabindex="0"
      @click="openNews(headline.id)"
      @keydown.enter="openNews(headline.id)"
    >
      <div class="feature-art" :style="headline.coverUrl ? undefined : placeholderStyle(headline.id + headline.title)">
        <img v-if="headline.coverUrl" :src="headline.coverUrl" :alt="headline.title" />
      </div>
      <div class="feature-body">
        <span class="pill accent">本期头条</span>
        <h2>{{ headline.title }}</h2>
        <p>{{ headline.summary }}</p>
        <span class="meta">
          <span class="av xs" :style="avatarStyle(headline.author.id)" :title="headline.author.name">
            <img v-if="headline.author.avatarUrl" :src="headline.author.avatarUrl" :alt="headline.author.name" loading="lazy" />
            <template v-else>{{ avatarLetter(headline.author.name) }}</template>
          </span>
          {{ headline.author.name }} · {{ newsDate(headline.publishedAt) }} · {{ headline.viewCount ?? 0 }} 次阅读
        </span>
      </div>
    </article>

    <div class="list-head">
      <div class="chips" role="tablist" aria-label="新闻分类">
        <button
          v-for="chip in [{ code: 'all', name: '全部' }, ...CATEGORY_OPTIONS]"
          :key="chip.code"
          type="button"
          class="chip"
          :class="{ 'is-on': category === chip.code }"
          role="tab"
          :aria-selected="category === chip.code"
          @click="switchCategory(chip.code)"
        >
          {{ chip.name }}
        </button>
      </div>
      <span class="count">{{ total ?? '—' }} 条</span>
    </div>

    <div v-if="loading" class="list" aria-hidden="true">
      <div v-for="i in 5" :key="i" class="list__item">
        <BaseSkeleton width="132px" height="92px" rounded="10px" />
        <div class="list__body" style="display: flex; flex-direction: column; gap: 8px">
          <BaseSkeleton width="62%" height="16px" />
          <BaseSkeleton width="100%" height="13px" />
          <BaseSkeleton width="38%" height="12px" />
        </div>
      </div>
    </div>

    <div v-else-if="error" class="card card--pad">
      <BaseEmpty title="列表没有加载出来" :desc="error" icon="refresh">
        <BaseButton size="sm" style="margin-top: 10px" @click="load(true)">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <BaseEmpty
      v-else-if="visibleItems.length === 0 && !headline"
      :title="category === 'all' && !tag ? '还没有发布新闻' : '这个分类还没有内容'"
      :desc="category === 'all' && !tag ? '第一篇半岛故事，正在路上。' : '换个分类看看，或回到全部。'"
      icon="news"
    >
      <BaseButton v-if="category !== 'all' || tag" size="sm" style="margin-top: 10px" @click="switchCategory('all')">
        查看全部
      </BaseButton>
    </BaseEmpty>

    <div v-else-if="visibleItems.length > 0" class="list news-list">
      <article
        v-for="item in visibleItems"
        :key="item.id"
        class="list__item news-row"
        role="link"
        tabindex="0"
        @click="openNews(item.id)"
        @keydown.enter="openNews(item.id)"
      >
        <div class="list__thumb news-thumb" :style="coverOf(item) ? undefined : placeholderStyle(item.id + item.title)">
          <img v-if="coverOf(item)" :src="coverOf(item)!" :alt="item.title" loading="lazy" />
        </div>
        <div class="list__body news-main">
          <div class="news-top">
            <span v-if="item.pinned" class="pill warn">置顶</span>
            <span class="tag">{{ CATEGORY_NAME[item.category] ?? item.category }}</span>
          </div>
          <h3 class="list__title">{{ item.title }}</h3>
          <p class="news-summary">{{ item.summary }}</p>
          <span class="meta">
            <span class="av xs" :style="avatarStyle(item.author.id)" :title="item.author.name">
              <img v-if="item.author.avatarUrl" :src="item.author.avatarUrl" :alt="item.author.name" loading="lazy" />
              <template v-else>{{ avatarLetter(item.author.name) }}</template>
            </span>
            {{ item.author.name }} · {{ newsDate(item.publishedAt) }} · {{ item.viewCount ?? 0 }} 次阅读
          </span>
        </div>
      </article>
    </div>

    <div v-if="nextCursor" class="load-more">
      <BaseButton variant="ghost" :loading="loadingMore" @click="load(false)">加载更多</BaseButton>
    </div>
  </div>
</template>

<style scoped>
.news-page {
  padding-bottom: 8px;
}

.feature {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  overflow: hidden;
  margin-bottom: 4px;
  cursor: pointer;
  border-radius: var(--r);
  transition: box-shadow 0.2s ease, transform 0.2s ease;
}

.feature:hover {
  box-shadow: var(--sh-2);
  transform: translateY(-2px);
}

.feature-art {
  display: block;
  min-height: 260px;
  overflow: hidden;
  background: var(--sand);
}

.feature-art img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.feature-body {
  padding: 26px 28px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  justify-content: center;
}

.feature-body h2 {
  font-family: var(--serif);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.4;
  margin-top: 4px;
}

.feature-body p {
  font-size: 13px;
  color: var(--ink-2);
  line-height: 1.75;
}

.news-page .pill {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 22px;
  padding: 0 9px;
  border: 0;
  border-radius: 999px;
  font-size: 11px;
  white-space: nowrap;
  background: var(--sand);
  color: var(--ink-2);
}

.news-page .pill.accent {
  background: var(--accent-soft);
  color: var(--accent-d);
}

.news-page .pill.warn {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.meta {
  color: var(--ink-3);
  font-size: 12.5px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.av {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: var(--accent);
  color: var(--card);
  display: inline-grid;
  place-items: center;
  font-size: 13px;
  font-weight: 500;
  flex: 0 0 auto;
  letter-spacing: 0;
}

.av.xs {
  width: 22px;
  height: 22px;
  font-size: 10.5px;
}

.av img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: 50%;
}

.list-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin: 18px 0 12px;
  flex-wrap: wrap;
}

.chips {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
}

.chip {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ink-2);
  font-size: 12.5px;
  transition: background 0.15s ease, color 0.15s ease;
}

.chip:hover {
  background: var(--sand);
}

.chip.is-on {
  background: var(--ink);
  color: #fbf7f1;
}

.count {
  font-size: 12px;
  color: var(--ink-3);
}

.news-list {
  display: flex;
  flex-direction: column;
}

.news-row {
  display: flex;
  gap: 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--line-soft);
  cursor: pointer;
}

.news-row:last-child {
  border-bottom: 0;
}

.news-thumb {
  width: 132px;
  height: 92px;
  border-radius: 10px;
  overflow: hidden;
  flex: 0 0 auto;
  background: var(--sand);
}

.news-thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.news-main {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.news-top {
  display: flex;
  gap: 6px;
  align-items: center;
}

.tag {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 8px;
  border-radius: 6px;
  background: var(--sand);
  color: var(--ink-2);
  font-size: 11px;
  letter-spacing: 0.02em;
  white-space: nowrap;
}

.news-main .list__title {
  font-size: 14.5px;
  font-weight: 500;
  line-height: 1.5;
}

.news-summary {
  font-size: 12.5px;
  color: var(--ink-3);
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.news-row:hover .list__title {
  color: var(--accent-d);
}

.load-more {
  display: flex;
  justify-content: center;
  padding: 22px 0 4px;
}

@media (max-width: 980px) {
  .feature {
    grid-template-columns: minmax(0, 1fr);
  }

  .feature-art {
    min-height: 200px;
    aspect-ratio: 16 / 9;
  }
}

@media (max-width: 700px) {
  .feature-body {
    padding: 18px;
  }

  .feature-body h2 {
    font-size: 19px;
  }

  .news-thumb {
    width: 96px;
    height: 74px;
  }
}
</style>
