<script setup lang="ts">
import { ref, watch } from 'vue';
import { useInfiniteList } from '@/composables/useInfinite';
import { formatDateTime, relativeTime } from '@/lib/date';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  fetchAdminAuditLogs,
  type AdminAuditLog,
  type AdminAuditLogPage,
} from '../api';

const action = ref('');
const actor = ref('');
const from = ref('');
const to = ref('');

function toIso(value: string): string | undefined {
  if (!value) return undefined;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString();
}

function fetchPage(cursor?: string): Promise<AdminAuditLogPage> {
  return fetchAdminAuditLogs({
    action: action.value.trim() || undefined,
    actorId: actor.value.trim() || undefined,
    from: toIso(from.value),
    to: toIso(to.value),
    cursor,
    limit: 30,
  });
}

const list = useInfiniteList<AdminAuditLog>(fetchPage);

function applyFilters() {
  void list.reload();
}

function clearFilters() {
  action.value = '';
  actor.value = '';
  from.value = '';
  to.value = '';
  void list.reload();
}

watch([from, to], (next) => {
  const [start, end] = next;
  if (start && end && start > end) return;
  applyFilters();
});
</script>

<template>
  <div class="admin-tab">
    <BaseCard pad>
      <div class="admin-filters">
        <BaseInput v-model="action" label="操作类型" placeholder="如 admin.setting.updated" />
        <BaseInput v-model="actor" label="操作人 ID" placeholder="成员 UUID" />
        <BaseInput v-model="from" label="开始时间" type="datetime-local" />
        <BaseInput v-model="to" label="结束时间" type="datetime-local" />
        <div class="admin-filters__actions">
          <BaseButton variant="ghost" size="sm" @click="clearFilters">重置</BaseButton>
          <BaseButton variant="soft" size="sm" @click="applyFilters">
            <BaseIcon name="filter" :size="14" />筛选
          </BaseButton>
        </div>
      </div>
    </BaseCard>

    <BaseCard pad>
      <div v-if="list.loading.value" class="admin-log-skeleton">
        <BaseSkeleton v-for="i in 6" :key="i" height="40px" />
      </div>

      <BaseEmpty v-else-if="list.error.value" title="日志加载失败" desc="请稍后重试" icon="info">
        <BaseButton variant="ghost" size="sm" @click="applyFilters">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>

      <BaseEmpty v-else-if="list.items.value.length === 0" title="没有匹配的日志" desc="调整筛选条件或时间范围再试试。" icon="clock" />

      <template v-else>
        <table class="table admin-logs">
          <thead>
            <tr>
              <th>时间</th>
              <th>操作人</th>
              <th>操作</th>
              <th>对象</th>
              <th>请求 ID</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="log in list.items.value" :key="log.id">
              <td class="admin-logs__time">
                <span :title="formatDateTime(log.createdAt)">{{ relativeTime(log.createdAt) }}</span>
              </td>
              <td>{{ log.actor?.name ?? '系统' }}</td>
              <td><code class="admin-logs__code">{{ log.action }}</code></td>
              <td class="admin-logs__target">{{ log.targetLabel ?? log.targetType ?? '—' }}</td>
              <td>
                <BaseChip v-if="log.requestId" class="admin-logs__req">{{ log.requestId.slice(0, 8) }}</BaseChip>
                <span v-else class="admin-logs__muted">—</span>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="list.hasMore.value" class="admin-more">
          <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
            加载更多
          </BaseButton>
        </div>
      </template>
    </BaseCard>
  </div>
</template>

<style scoped>
.admin-tab {
  display: flex;
  flex-direction: column;
  gap: 18px;
}

.admin-filters {
  display: grid;
  grid-template-columns: repeat(4, minmax(140px, 1fr)) auto;
  gap: 12px;
  align-items: end;
}

.admin-filters__actions {
  display: flex;
  gap: 8px;
  padding-bottom: 2px;
}

.admin-log-skeleton {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.admin-logs__time {
  color: var(--ink-3);
  font-size: 12.5px;
  white-space: nowrap;
}

.admin-logs__code {
  font-size: 12px;
  color: var(--ink-2);
  background: var(--sand);
  border-radius: 6px;
  padding: 2px 7px;
  white-space: nowrap;
}

.admin-logs__target {
  color: var(--ink-2);
  font-size: 13px;
}

.admin-logs__req {
  font-family: var(--serif);
}

.admin-logs__muted {
  color: var(--ink-3);
}

.admin-more {
  display: flex;
  justify-content: center;
  padding-top: 14px;
}

@media (max-width: 900px) {
  .admin-filters {
    grid-template-columns: 1fr 1fr;
  }

  .admin-filters__actions {
    grid-column: 1 / -1;
  }
}
</style>
