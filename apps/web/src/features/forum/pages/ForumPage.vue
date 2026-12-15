<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  BOARD_LABELS,
  BOARD_OPTIONS,
  listPosts,
  setLike,
  type ForumBoard,
  type ForumListResponse,
  type ForumPostListItem,
} from '../api';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const toast = useToast();

type BoardFilter = 'all' | ForumBoard;
type SortKey = 'latest' | 'hot';

function normalizeBoard(value: unknown): BoardFilter {
  return BOARD_OPTIONS.some((item) => item.value === value) ? (value as ForumBoard) : 'all';
}

const board = ref<BoardFilter>(normalizeBoard(route.query.board));
const sort = ref<SortKey>('latest');
const likingId = ref<string | null>(null);

function fetchPage(cursor?: string): Promise<ForumListResponse> {
  return listPosts({
    board: board.value,
    status: 'published',
    cursor,
    limit: 20,
  });
}

const list = useInfiniteList<ForumPostListItem>(fetchPage, { immediate: false });

const displayItems = computed(() => {
  const items = [...list.items.value];
  if (sort.value === 'hot') {
    items.sort(
      (a, b) =>
        b.likeCount + b.commentCount * 2 - (a.likeCount + a.commentCount * 2) ||
        b.publishedAt?.localeCompare(a.publishedAt ?? '') ||
        0,
    );
  }
  return items;
});

function load(reset = true) {
  return reset ? list.reload() : list.loadMore();
}

function changeBoard(next: BoardFilter) {
  if (board.value === next) return;
  board.value = next;
  void router.replace({ query: { ...route.query, board: next === 'all' ? undefined : next } });
}

watch(
  () => route.query.board,
  (value) => {
    const next = normalizeBoard(value);
    if (next !== board.value) {
      board.value = next;
      void load(true);
    }
  },
);

watch(board, () => void load(true), { immediate: true });

async function toggleLike(post: ForumPostListItem) {
  if (likingId.value) return;
  likingId.value = post.id;
  const target = !post.likedByMe;
  try {
    const result = await setLike(post.id, target);
    post.likedByMe = result.liked;
    post.likeCount = result.likeCount;
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  } finally {
    likingId.value = null;
  }
}

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

const boardLabel = computed(() => (board.value === 'all' ? '全部板块' : BOARD_LABELS[board.value]));
</script>

<template>
  <div class="forum-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">论坛 · 实名交流</p>
        <h1 class="page-title">员工论坛</h1>
        <p class="page-desc">有人问、有人答，说错了可以改，越界了有人管。请以真实姓名发言，保持温和与克制。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="can('forum.post.create')" variant="primary" @click="router.push('/forum/new')">
          <BaseIcon name="plus" :size="16" />
          发帖
        </BaseButton>
      </div>
    </header>

    <div class="forum-toolbar">
      <div class="forum-chips" role="tablist" aria-label="板块筛选">
        <button
          type="button"
          class="forum-chip"
          :class="{ 'is-active': board === 'all' }"
          role="tab"
          :aria-selected="board === 'all'"
          @click="changeBoard('all')"
        >
          全部
        </button>
        <button
          v-for="item in BOARD_OPTIONS"
          :key="item.value"
          type="button"
          class="forum-chip"
          :class="{ 'is-active': board === item.value }"
          role="tab"
          :aria-selected="board === item.value"
          @click="changeBoard(item.value)"
        >
          {{ item.label }}
        </button>
      </div>

      <div class="forum-sorts" role="tablist" aria-label="排序">
        <button
          type="button"
          class="forum-sort"
          :class="{ 'is-active': sort === 'latest' }"
          role="tab"
          :aria-selected="sort === 'latest'"
          @click="sort = 'latest'"
        >
          最新
        </button>
        <button
          type="button"
          class="forum-sort"
          :class="{ 'is-active': sort === 'hot' }"
          role="tab"
          :aria-selected="sort === 'hot'"
          @click="sort = 'hot'"
        >
          热门
        </button>
      </div>
    </div>

    <div v-if="list.error.value" class="card forum-error" role="alert">
      <p>{{ errorText(list.error.value) }}</p>
      <BaseButton size="sm" @click="load(true)">重试</BaseButton>
    </div>

    <div v-else-if="list.loading.value" class="forum-list">
      <div v-for="i in 4" :key="i" class="forum-card forum-card--skeleton">
        <div class="forum-like forum-like--ghost">
          <BaseSkeleton width="20px" height="18px" rounded="6px" />
          <BaseSkeleton width="16px" height="10px" rounded="4px" />
        </div>
        <div class="forum-card__body">
          <BaseSkeleton width="62%" height="15px" />
          <BaseSkeleton width="100%" height="12px" />
          <BaseSkeleton width="44%" height="11px" />
        </div>
      </div>
    </div>

    <div v-else-if="displayItems.length === 0" class="card">
      <BaseEmpty title="这个板块还没有帖子" icon="forum" desc="不妨由你开个头，写点工作里的求助或生活里的小事。">
        <BaseButton
          v-if="can('forum.post.create')"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="router.push('/forum/new')"
        >
          发第一帖
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else class="forum-list">
      <article v-for="post in displayItems" :key="post.id" class="forum-card">
        <button
          type="button"
          class="forum-like"
          :class="{ 'is-liked': post.likedByMe }"
          :aria-pressed="post.likedByMe"
          :aria-label="post.likedByMe ? '取消点赞' : '点赞'"
          :disabled="likingId === post.id"
          @click="toggleLike(post)"
        >
          <BaseIcon name="heart" :size="17" />
          <span>{{ formatNumber(post.likeCount) }}</span>
        </button>

        <div class="forum-card__body">
          <router-link class="forum-card__title" :to="`/forum/${post.id}`">{{ post.title }}</router-link>
          <p class="forum-card__excerpt">{{ post.excerpt }}</p>
          <div class="forum-card__meta">
            <span class="forum-card__board">{{ BOARD_LABELS[post.board] }}</span>
            <span v-if="post.pinned" class="forum-pill forum-pill--gold">置顶</span>
            <span v-if="post.status === 'pending'" class="forum-pill forum-pill--gold">待审核</span>
            <span v-else-if="post.status === 'rejected'" class="forum-pill forum-pill--bad">已驳回</span>
            <span class="forum-card__author">{{ post.author.name }}</span>
            <span v-if="post.author.dept" class="muted">{{ post.author.dept }}</span>
            <span class="muted">{{ relativeTime(post.publishedAt ?? post.createdAt) }}</span>
            <span class="forum-card__tags">
              <BaseChip v-for="tag in post.tags.slice(0, 3)" :key="tag">{{ tag }}</BaseChip>
            </span>
            <span class="forum-card__comments">
              <BaseIcon name="message" :size="13" />
              {{ formatNumber(post.commentCount) }}
            </span>
          </div>
        </div>
      </article>

      <div v-if="list.hasMore.value" class="forum-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="load(false)">加载更多</BaseButton>
      </div>
      <p class="forum-footnote">{{ boardLabel }} · 实名发言，观点可以不同，语气请留余地。</p>
    </div>
  </div>
</template>

<style scoped>
.forum-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.forum-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.forum-chip {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 12.5px;
}

.forum-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.forum-sorts {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
}

.forum-sort {
  height: 26px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  color: var(--ink-3);
}

.forum-sort.is-active {
  background: var(--sand);
  color: var(--ink);
}

.forum-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.forum-card {
  display: flex;
  align-items: stretch;
  gap: 16px;
  padding: 16px 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--sh-1);
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.forum-card:hover {
  border-color: #E0CDB9;
  box-shadow: var(--sh-2);
}

.forum-card--skeleton {
  pointer-events: none;
}

.forum-like {
  width: 46px;
  min-height: 46px;
  flex: 0 0 46px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  border-radius: 10px;
  background: var(--sand);
  border: 1px solid transparent;
  color: var(--ink-3);
  font-size: 11.5px;
  transition: color 0.14s ease, background 0.14s ease, border-color 0.14s ease;
}

.forum-like:hover {
  color: var(--accent-d);
}

.forum-like.is-liked {
  background: var(--accent-soft);
  border-color: #F0D5C4;
  color: var(--accent-d);
}

.forum-like--ghost {
  background: var(--sand);
  pointer-events: none;
}

.forum-card__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.forum-card__title {
  font-size: 15px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--ink);
}

.forum-card__title:hover {
  color: var(--accent-d);
}

.forum-card__excerpt {
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.forum-card__meta {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--ink-3);
}

.forum-card__board {
  color: var(--ink-2);
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--sand);
}

.forum-card__author {
  color: var(--ink-2);
}

.forum-card__tags {
  display: inline-flex;
  gap: 5px;
  flex-wrap: wrap;
}

.forum-card__comments {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  color: var(--ink-3);
}

.forum-pill {
  height: 22px;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 11px;
}

.forum-pill--gold {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.forum-pill--bad {
  background: #FBE7E1;
  color: var(--bad-text);
}

.forum-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.forum-more {
  display: flex;
  justify-content: center;
  padding: 12px 0 4px;
}

.forum-footnote {
  text-align: center;
  font-size: 11.5px;
  color: var(--ink-3);
  padding: 6px 0 2px;
}

@media (max-width: 700px) {
  .forum-card {
    padding: 12px;
    gap: 12px;
  }

  .forum-card__tags {
    display: none;
  }

  .forum-card__comments {
    margin-left: 0;
  }
}
</style>
