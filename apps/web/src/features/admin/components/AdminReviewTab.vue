<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import { fetchAdminReviewsSummary, type AdminReviewsSummary } from '../api';

const summary = ref<AdminReviewsSummary | null>(null);
const loading = ref(true);
const error = ref('');

const STATUS_LABELS: Array<{ key: string; label: string; tone: 'gold' | 'olive' | 'bad' | 'default' }> = [
  { key: 'pending', label: '待审核', tone: 'gold' },
  { key: 'approved', label: '已通过', tone: 'olive' },
  { key: 'rejected', label: '已驳回', tone: 'bad' },
  { key: 'draft', label: '草稿', tone: 'default' },
];

const TARGET_LABELS: Record<string, string> = {
  forum_post: '论坛帖子',
  qa_question: '问答',
  kbar_post: 'K 吧动态',
  news: '新闻',
};

const statusRows = computed(() =>
  STATUS_LABELS.map((item) => ({
    ...item,
    count: summary.value?.statusCounts[item.key] ?? 0,
  })),
);

const targetRows = computed(() => {
  if (!summary.value) return [];
  return Object.entries(summary.value.targetCounts).map(([targetType, counts]) => ({
    targetType,
    label: TARGET_LABELS[targetType] ?? targetType,
    pending: counts.pending ?? 0,
    approved: counts.approved ?? 0,
    rejected: counts.rejected ?? 0,
    draft: counts.draft ?? 0,
  }));
});

function errorText(value: unknown): string {
  if (value instanceof ApiError) return value.message;
  return '审核汇总加载失败，请稍后重试';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    summary.value = await fetchAdminReviewsSummary();
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="admin-tab">
    <BaseCard v-if="loading" pad>
      <BaseSkeleton height="16px" width="40%" />
      <BaseSkeleton height="80px" width="100%" />
    </BaseCard>

    <BaseCard v-else-if="error" pad>
      <BaseEmpty title="审核汇总加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </BaseCard>

    <template v-else-if="summary">
      <BaseCard pad>
        <template #header>
          <h3 class="card__title">审核队列概览</h3>
          <p class="card__sub">{{ summary.note }}</p>
        </template>

        <div class="admin-review-status">
          <div v-for="row in statusRows" :key="row.key" class="admin-review-status__cell">
            <p class="admin-review-status__value">{{ formatNumber(row.count) }}</p>
            <BaseChip :tone="row.tone">{{ row.label }}</BaseChip>
          </div>
        </div>

        <div class="admin-review-cta">
          <p class="admin-review-cta__text">
            审核队列、通过与驳回由内容模块负责，后台只做聚合展示。
          </p>
          <router-link class="btn btn--primary" to="/admin/review">
            进入审核队列
            <BaseIcon name="arrowRight" :size="15" />
          </router-link>
        </div>
      </BaseCard>

      <BaseCard pad>
        <template #header>
          <h3 class="card__title">按内容类型</h3>
          <p class="card__sub">各队列的状态分布</p>
        </template>
        <table v-if="targetRows.length" class="table">
          <thead>
            <tr>
              <th>内容类型</th>
              <th>待审核</th>
              <th>已通过</th>
              <th>已驳回</th>
              <th>草稿</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="row in targetRows" :key="row.targetType">
              <td>{{ row.label }}</td>
              <td>{{ formatNumber(row.pending) }}</td>
              <td>{{ formatNumber(row.approved) }}</td>
              <td>{{ formatNumber(row.rejected) }}</td>
              <td>{{ formatNumber(row.draft) }}</td>
            </tr>
          </tbody>
        </table>
        <BaseEmpty v-else title="暂无审核数据" icon="shield" />
      </BaseCard>

      <BaseCard pad>
        <template #header>
          <h3 class="card__title">最早待审</h3>
          <p class="card__sub">按提交时间升序，最多 20 条</p>
        </template>
        <ul v-if="summary.pending.length" class="admin-pending">
          <li v-for="item in summary.pending" :key="`${item.targetType}-${item.targetId}`" class="admin-pending__item">
            <div class="admin-pending__text">
              <BaseChip tone="gold">{{ TARGET_LABELS[item.targetType] ?? item.targetType }}</BaseChip>
              <span class="admin-pending__id">{{ item.targetId.slice(0, 8) }}</span>
            </div>
            <time class="admin-pending__time" :datetime="item.submittedAt">
              {{ relativeTime(item.submittedAt) }}
            </time>
          </li>
        </ul>
        <BaseEmpty v-else title="待审队列已清空" desc="没有积压内容需要处理。" icon="check" />
      </BaseCard>
    </template>
  </div>
</template>

<style scoped>
.admin-tab {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.admin-review-status {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 12px;
}

.admin-review-status__cell {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 14px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--bg);
}

.admin-review-status__value {
  font-family: var(--serif);
  font-size: 26px;
  color: var(--ink);
}

.admin-review-cta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  margin-top: 16px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
}

.admin-review-cta__text {
  font-size: 13px;
  color: var(--ink-2);
  max-width: 520px;
}

.admin-pending {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.admin-pending__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--line);
}

.admin-pending__item:last-child {
  border-bottom: 0;
}

.admin-pending__text {
  display: flex;
  align-items: center;
  gap: 9px;
  min-width: 0;
}

.admin-pending__id {
  font-size: 12px;
  color: var(--ink-3);
}

.admin-pending__time {
  font-size: 12px;
  color: var(--ink-3);
  white-space: nowrap;
}
</style>
