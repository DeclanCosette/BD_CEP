<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { relativeTime } from '@/lib/date';
import { ApiError } from '@/api/client';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  BOARD_LABELS,
  listReviews,
  passReview,
  rejectReview,
  type ReviewItem,
  type ReviewListResponse,
  type ReviewStatusCounts,
  type ReviewStatusFilter,
} from '../api';

const props = withDefaults(defineProps<{ embedded?: boolean }>(), { embedded: false });

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const toast = useToast();

const STATUS_FILTERS: Array<{ key: ReviewStatusFilter; label: string; empty: string }> = [
  { key: 'pending', label: '待审核', empty: '队列清空了' },
  { key: 'approved', label: '已发布', empty: '还没有已发布的内容' },
  { key: 'rejected', label: '已驳回', empty: '没有被驳回的内容' },
];

const TARGET_LABELS: Record<string, string> = {
  forum_post: '帖子',
  qa_question: '问答',
  kbar_post: 'K 吧',
};

function normalizeStatus(value: unknown): ReviewStatusFilter {
  return value === 'approved' || value === 'rejected' || value === 'all' ? value : 'pending';
}

const status = ref<ReviewStatusFilter>(normalizeStatus(route.query.status));
const statusCounts = ref<ReviewStatusCounts | null>(null);
const actingId = ref<string | null>(null);

const rejectOpen = ref(false);
const rejectTarget = ref<ReviewItem | null>(null);
const rejectReason = ref('');
const rejectError = ref('');
const rejecting = ref(false);

const counts = computed(() => statusCounts.value);

function fetchPage(cursor?: string): Promise<ReviewListResponse> {
  return listReviews({
    status: status.value,
    targetType: 'all',
    cursor,
    limit: 20,
  }).then((page) => {
    if (!cursor && page.statusCounts) statusCounts.value = page.statusCounts;
    return page;
  });
}

const list = useInfiniteList<ReviewItem>(fetchPage, { immediate: false });

function load(reset = true) {
  return reset ? list.reload() : list.loadMore();
}

function changeStatus(next: ReviewStatusFilter) {
  if (status.value === next) return;
  status.value = next;
  void router.replace({ query: { ...route.query, status: next === 'pending' ? undefined : next } });
}

watch(
  () => route.query.status,
  (value) => {
    const next = normalizeStatus(value);
    if (next !== status.value) {
      status.value = next;
      void load(true);
    }
  },
);

watch(status, () => void load(true), { immediate: true });

const activeFilter = computed(
  () => STATUS_FILTERS.find((item) => item.key === status.value) ?? STATUS_FILTERS[0],
);

const totalCount = computed(() => {
  if (!counts.value) return null;
  if (status.value === 'approved') return counts.value.approved;
  if (status.value === 'rejected') return counts.value.rejected;
  return counts.value.pending;
});

function authorLabel(item: ReviewItem): string {
  return item.author?.name ?? '同事';
}

function boardLabel(item: ReviewItem): string {
  return item.board ? BOARD_LABELS[item.board] : '—';
}

function openDetail(item: ReviewItem) {
  if (item.targetType === 'forum_post') void router.push(`/forum/${item.targetId}`);
  else if (item.targetType === 'qa_question') void router.push(`/qa/${item.targetId}`);
}

async function approve(item: ReviewItem) {
  if (actingId.value) return;
  actingId.value = item.id;
  try {
    await passReview(item.id);
    list.items.value = list.items.value.filter((row) => row.id !== item.id);
    if (statusCounts.value) {
      statusCounts.value.pending = Math.max(0, statusCounts.value.pending - 1);
      statusCounts.value.approved += 1;
    }
    toast.success('已通过，内容已发布');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  } finally {
    actingId.value = null;
  }
}

function openReject(item: ReviewItem) {
  rejectTarget.value = item;
  rejectReason.value = '';
  rejectError.value = '';
  rejectOpen.value = true;
}

async function submitReject() {
  if (!rejectTarget.value) return;
  const reason = rejectReason.value.trim();
  if (reason.length < 5) {
    rejectError.value = '驳回理由至少 5 个字';
    return;
  }
  rejecting.value = true;
  rejectError.value = '';
  const target = rejectTarget.value;
  try {
    await rejectReview(target.id, reason);
    list.items.value = list.items.value.filter((row) => row.id !== target.id);
    if (statusCounts.value) {
      statusCounts.value.pending = Math.max(0, statusCounts.value.pending - 1);
      statusCounts.value.rejected += 1;
    }
    rejectOpen.value = false;
    rejectTarget.value = null;
    toast.success('已驳回，作者会收到理由');
  } catch (e) {
    rejectError.value = e instanceof ApiError ? e.message : '提交失败，请稍后重试';
  } finally {
    rejecting.value = false;
  }
}

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}
</script>

<template>
  <div class="review-page" :class="{ 'review-page--embedded': props.embedded }">
    <header v-if="!props.embedded" class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">管理 · 内容审核</p>
        <h1 class="page-title">内容审核</h1>
        <p class="page-desc">先审后发，越界的内容在这里拦下。通过前请确认无客户信息与不当言论，驳回时把理由写清楚。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="ghost" :loading="list.loading.value" @click="load(true)">
          <BaseIcon name="refresh" :size="15" />
          刷新
        </BaseButton>
      </div>
    </header>

    <div v-if="props.embedded && can('admin.review.read')" class="review-embedded-bar">
      <p class="review-embedded-hint">审核队列 · 先审后发，通过前请确认无客户信息与不当言论</p>
      <BaseButton variant="ghost" size="sm" :loading="list.loading.value" @click="load(true)">
        <BaseIcon name="refresh" :size="15" />
        刷新
      </BaseButton>
    </div>

    <div v-if="!can('admin.review.read')" class="card">
      <BaseEmpty title="没有访问权限" desc="内容审核仅对审核员与管理员开放。" icon="lock" />
    </div>

    <template v-else>
      <section class="review-stat" aria-label="审核统计">
        <div class="review-stat__cell">
          <p class="review-stat__value">{{ counts ? counts.pending : '—' }}</p>
          <p class="review-stat__label">待审核</p>
        </div>
        <div class="review-stat__cell">
          <p class="review-stat__value">{{ counts ? counts.rejected : '—' }}</p>
          <p class="review-stat__label">已驳回</p>
        </div>
        <div class="review-stat__cell">
          <p class="review-stat__value">{{ counts ? counts.approved : '—' }}</p>
          <p class="review-stat__label">已发布</p>
        </div>
        <div class="review-stat__cell">
          <p class="review-stat__value">{{ counts ? counts.drafts : '—' }}</p>
          <p class="review-stat__label">草稿</p>
        </div>
      </section>

      <div class="review-chips" role="tablist" aria-label="审核状态筛选">
        <button
          v-for="item in STATUS_FILTERS"
          :key="item.key"
          type="button"
          class="review-chip"
          :class="{ 'is-active': status === item.key }"
          role="tab"
          :aria-selected="status === item.key"
          @click="changeStatus(item.key)"
        >
          {{ item.label }}
          <span v-if="item.key === 'pending' && counts" class="review-chip__count">{{ counts.pending }}</span>
        </button>
      </div>

      <div v-if="list.error.value" class="card review-error" role="alert">
        <p>{{ errorText(list.error.value) }}</p>
        <BaseButton size="sm" @click="load(true)">重试</BaseButton>
      </div>

      <div v-else-if="list.loading.value" class="review-list">
        <div v-for="i in 5" :key="i" class="review-row review-row--skeleton">
          <div class="review-row__body">
            <BaseSkeleton width="52%" height="14px" />
            <BaseSkeleton width="82%" height="12px" />
            <BaseSkeleton width="34%" height="11px" />
          </div>
        </div>
      </div>

      <div v-else-if="list.items.value.length === 0" class="card">
        <BaseEmpty :title="activeFilter.empty" icon="check">
          <BaseButton
            v-if="status !== 'pending'"
            size="sm"
            variant="ghost"
            style="margin-top: 6px"
            @click="changeStatus('pending')"
          >
            查看待审核
          </BaseButton>
        </BaseEmpty>
      </div>

      <div v-else class="review-list">
        <article v-for="item in list.items.value" :key="item.id" class="review-row">
          <div class="review-row__body">
            <div class="review-row__title-line">
              <button type="button" class="review-row__title" @click="openDetail(item)">
                {{ item.title }}
              </button>
              <span class="review-pill review-pill--type">{{ TARGET_LABELS[item.targetType] ?? item.targetType }}</span>
              <span v-if="item.status === 'pending'" class="review-pill review-pill--gold">待审核</span>
              <span v-else-if="item.status === 'approved'" class="review-pill review-pill--olive">已发布</span>
              <span v-else-if="item.status === 'rejected'" class="review-pill review-pill--bad">已驳回</span>
              <span v-if="item.overdue" class="review-pill review-pill--bad">超时</span>
            </div>
            <p class="review-row__excerpt">{{ item.excerpt || '（无摘要）' }}</p>
            <div class="review-row__meta">
              <BaseAvatar :name="authorLabel(item)" size="xs" />
              <span>{{ authorLabel(item) }}</span>
              <span class="muted">{{ boardLabel(item) }}</span>
              <span class="muted">提交于 {{ relativeTime(item.submittedAt) }}</span>
              <span v-if="item.reason" class="muted review-row__reason">理由：{{ item.reason }}</span>
            </div>
          </div>

          <div class="review-row__actions">
            <template v-if="item.status === 'pending'">
              <BaseButton
                size="sm"
                variant="soft"
                :disabled="!!actingId"
                :loading="actingId === item.id"
                @click="approve(item)"
              >
                通过
              </BaseButton>
              <BaseButton size="sm" variant="danger" :disabled="!!actingId" @click="openReject(item)">
                驳回
              </BaseButton>
            </template>
            <BaseButton v-else size="sm" variant="ghost" @click="openDetail(item)">查看</BaseButton>
          </div>
        </article>

        <div v-if="list.hasMore.value" class="review-more">
          <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="load(false)">加载更多</BaseButton>
        </div>
        <p v-if="totalCount != null" class="review-footnote">当前筛选共 {{ totalCount }} 条</p>
      </div>
    </template>

    <BaseModal v-model:open="rejectOpen" title="驳回内容" size="sm" labelled-by="review-reject-title">
      <div class="review-reject">
        <p v-if="rejectTarget" class="review-reject__target">《{{ rejectTarget.title }}》</p>
        <BaseTextarea
          v-model="rejectReason"
          :rows="4"
          :maxlength="200"
          :error="rejectError"
          hint="5—200 字，会通知作者，请写清楚需要怎么改"
          placeholder="例如：正文包含客户真实姓名，请脱敏后重新提交。"
        />
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="rejectOpen = false">取消</BaseButton>
        <BaseButton
          variant="danger"
          :loading="rejecting"
          :disabled="rejectReason.trim().length < 5"
          @click="submitReject"
        >
          确认驳回
        </BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.review-embedded-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.review-embedded-hint {
  font-size: 13px;
  color: var(--ink-2);
}

.review-stat {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  overflow: hidden;
  margin-bottom: 18px;
}

.review-stat__cell {
  padding: 16px 18px;
  border-left: 1px solid var(--line);
}

.review-stat__cell:first-child {
  border-left: 0;
}

.review-stat__value {
  font-family: var(--font);
  font-size: 24px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--accent-d);
}

.review-stat__label {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink-3);
}

.review-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 16px;
}

.review-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  background: var(--card);
  border: 1px solid var(--line);
  color: var(--ink-2);
  font-size: 12.5px;
}

.review-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #FBF7F1;
}

.review-chip__count {
  font-family: var(--font);
  font-size: 12px;
  opacity: 0.85;
}

.review-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.review-row {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 16px 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  box-shadow: var(--sh-1);
}

.review-row--skeleton {
  pointer-events: none;
}

.review-row__body {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.review-row__title-line {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
}

.review-row__title {
  font-size: 14px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--ink);
  text-align: left;
}

.review-row__title:hover {
  color: var(--accent-d);
}

.review-pill {
  height: 22px;
  display: inline-flex;
  align-items: center;
  padding: 0 8px;
  border-radius: 999px;
  font-size: 12px;
  background: var(--sand);
  color: var(--ink-3);
}

.review-pill--type {
  background: var(--sand);
  color: var(--ink-2);
}

.review-pill--gold {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.review-pill--olive {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.review-pill--bad {
  background: #FBE7E1;
  color: var(--bad-text);
}

.review-row__excerpt {
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.review-row__meta {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 12px;
  color: var(--ink-2);
}

.review-row__reason {
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.review-row__actions {
  width: 92px;
  flex: 0 0 92px;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.review-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.review-more {
  display: flex;
  justify-content: center;
  padding: 12px 0 4px;
}

.review-footnote {
  text-align: center;
  font-size: 12px;
  color: var(--ink-3);
  padding: 4px 0;
}

.review-reject {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.review-reject__target {
  font-size: 13px;
  color: var(--ink-2);
  padding: 8px 12px;
  border-radius: 9px;
  background: var(--sand);
}

@media (max-width: 980px) {
  .review-stat {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .review-stat__cell:nth-child(3) {
    border-left: 0;
    border-top: 1px solid var(--line);
  }

  .review-stat__cell:nth-child(4) {
    border-top: 1px solid var(--line);
  }
}

@media (max-width: 700px) {
  .review-row {
    flex-direction: column;
  }

  .review-row__actions {
    width: 100%;
    flex: none;
    flex-direction: row;
  }

  .review-row__actions :deep(.btn) {
    flex: 1;
  }
}
</style>
