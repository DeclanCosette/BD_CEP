<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { formatDateTime, relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import { fetchAdminMetrics, type AdminMetrics } from '../api';

const metrics = ref<AdminMetrics | null>(null);
const loading = ref(true);
const error = ref('');

const KPI_FIELDS: Array<{ key: keyof AdminMetrics['kpis']; label: string; hint: string }> = [
  { key: 'members', label: '在职成员', hint: '已启用账号' },
  { key: 'newPosts', label: '近 7 日新帖', hint: '已发布内容' },
  { key: 'pendingReviews', label: '待审核', hint: '先审后发队列' },
  { key: 'interactions', label: '近 7 日互动', hint: '赞 / 评 / 答 / 投票' },
];

function errorText(value: unknown): string {
  if (value instanceof ApiError) return value.message;
  return '数据加载失败，请稍后重试';
}

async function load() {
  loading.value = true;
  error.value = '';
  try {
    metrics.value = await fetchAdminMetrics('7d');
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
    <div v-if="loading" class="admin-kpis">
      <BaseCard v-for="i in 4" :key="i" class="admin-kpi" pad>
        <BaseSkeleton height="28px" width="60%" />
        <BaseSkeleton height="12px" width="40%" />
      </BaseCard>
    </div>

    <BaseCard v-else-if="error" pad>
      <BaseEmpty title="概览加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </BaseCard>

    <template v-else-if="metrics">
      <section class="admin-kpis" aria-label="关键指标">
        <BaseCard v-for="field in KPI_FIELDS" :key="field.key" class="admin-kpi" pad>
          <p class="admin-kpi__label">{{ field.label }}</p>
          <p class="admin-kpi__value">{{ formatNumber(metrics.kpis[field.key]) }}</p>
          <p class="admin-kpi__hint">{{ field.hint }}</p>
        </BaseCard>
      </section>

      <p class="admin-meta">
        统计窗口 {{ metrics.rangeDays }} 天 · 生成于 {{ formatDateTime(metrics.generatedAt) }}
      </p>

      <div class="admin-grid">
        <BaseCard pad>
          <template #header>
            <h3 class="card__title">待办事项</h3>
            <p class="card__sub">按影响面排序，点击直达对应页面</p>
          </template>
          <ul v-if="metrics.todos.length" class="admin-todo">
            <li v-for="todo in metrics.todos" :key="todo.key" class="admin-todo__item">
              <router-link class="admin-todo__link" :to="todo.link">
                <span class="admin-todo__count">{{ formatNumber(todo.count) }}</span>
                <span class="admin-todo__body">
                  <span class="admin-todo__title">{{ todo.title }}</span>
                  <span class="admin-todo__desc">{{ todo.desc }}</span>
                </span>
                <BaseChip :tone="todo.severity === 'warning' ? 'gold' : 'default'">
                  {{ todo.severity === 'warning' ? '需处理' : '跟进' }}
                </BaseChip>
              </router-link>
            </li>
          </ul>
          <BaseEmpty v-else title="暂无待办" desc="所有队列都已清空，保持得不错。" icon="check" />
        </BaseCard>

        <BaseCard pad>
          <template #header>
            <h3 class="card__title">策略状态</h3>
            <p class="card__sub">来自运营配置的实时开关</p>
          </template>
          <ul class="admin-policy">
            <li v-for="policy in metrics.policies" :key="policy.key" class="admin-policy__item">
              <div class="admin-policy__text">
                <span class="admin-policy__label">{{ policy.label }}</span>
                <span class="admin-policy__key">{{ policy.key }}</span>
              </div>
              <BaseChip :tone="policy.status === 'on' ? 'olive' : 'default'">{{ policy.value }}</BaseChip>
            </li>
          </ul>
        </BaseCard>
      </div>

      <BaseCard pad>
        <template #header>
          <h3 class="card__title">最近操作</h3>
          <p class="card__sub">最新 5 条审计记录</p>
        </template>
        <ul v-if="metrics.recentActions.length" class="admin-actions">
          <li v-for="action in metrics.recentActions" :key="action.id" class="admin-actions__item">
            <div class="admin-actions__main">
              <span class="admin-actions__actor">{{ action.actorName }}</span>
              <code class="admin-actions__code">{{ action.action }}</code>
              <span v-if="action.targetLabel" class="admin-actions__target">{{ action.targetLabel }}</span>
            </div>
            <time class="admin-actions__time" :datetime="action.createdAt">
              {{ relativeTime(action.createdAt) }}
            </time>
          </li>
        </ul>
        <BaseEmpty v-else title="还没有操作记录" icon="clock" />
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

.admin-kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}

.admin-kpi {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.admin-kpi__label {
  font-size: 12px;
  color: var(--ink-3);
  letter-spacing: 0.04em;
}

.admin-kpi__value {
  font-family: var(--serif);
  font-size: 30px;
  line-height: 1.1;
  color: var(--ink);
}

.admin-kpi__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.admin-meta {
  font-size: 12px;
  color: var(--ink-3);
}

.admin-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 18px;
}

.admin-todo {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.admin-todo__link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  color: inherit;
  transition: background 0.15s ease;
}

.admin-todo__link:hover {
  background: var(--sand);
}

.admin-todo__count {
  font-family: var(--serif);
  font-size: 24px;
  color: var(--accent);
  min-width: 36px;
  text-align: center;
}

.admin-todo__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  flex: 1;
  min-width: 0;
}

.admin-todo__title {
  font-size: 14px;
  color: var(--ink);
}

.admin-todo__desc {
  font-size: 12px;
  color: var(--ink-3);
}

.admin-policy {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.admin-policy__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.admin-policy__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.admin-policy__label {
  font-size: 14px;
  color: var(--ink);
}

.admin-policy__key {
  font-size: 11px;
  color: var(--ink-3);
}

.admin-actions {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.admin-actions__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 11px 0;
  border-bottom: 1px solid var(--line);
}

.admin-actions__item:last-child {
  border-bottom: 0;
}

.admin-actions__main {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  min-width: 0;
}

.admin-actions__actor {
  font-size: 14px;
  color: var(--ink);
}

.admin-actions__code {
  font-size: 11.5px;
  color: var(--ink-2);
  background: var(--sand);
  border-radius: 6px;
  padding: 2px 7px;
}

.admin-actions__target {
  font-size: 12px;
  color: var(--ink-3);
}

.admin-actions__time {
  font-size: 12px;
  color: var(--ink-3);
  white-space: nowrap;
}
</style>
