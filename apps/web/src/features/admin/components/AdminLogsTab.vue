<script setup lang="ts">
import { ref, watch } from 'vue';
import { useInfiniteList } from '@/composables/useInfinite';
import { asRecord, auditActionLabel, deltaNote, errorText, formatLogTime } from '../constants';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import {
  fetchAdminAuditLogs,
  type AdminAuditLog,
  type AdminAuditLogPage,
} from '../api';

const action = ref('');
const actor = ref('');
const from = ref('');
const to = ref('');
const total = ref(0);
const expandedId = ref<string | null>(null);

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
  }).then((page) => {
    total.value = page.total ?? 0;
    return page;
  });
}

const list = useInfiniteList<AdminAuditLog>(fetchPage);

function applyFilters() {
  expandedId.value = null;
  void list.reload();
}

function clearFilters() {
  action.value = '';
  actor.value = '';
  from.value = '';
  to.value = '';
  expandedId.value = null;
  void list.reload();
}

function toggleDetail(log: AdminAuditLog) {
  expandedId.value = expandedId.value === log.id ? null : log.id;
}

function noteOf(log: AdminAuditLog): string {
  const after = asRecord(log.after);
  if (!after) return '';
  if (typeof after.changeSummary === 'string' && after.changeSummary.trim()) return after.changeSummary;
  if (typeof after.reason === 'string' && after.reason.trim()) return after.reason;
  return deltaNote(log.before, log.after);
}

function jsonText(value: unknown): string {
  if (value === null || value === undefined) return '—';
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

watch([from, to], (next) => {
  const [start, end] = next;
  if (start && end && start > end) return;
  applyFilters();
});
</script>

<template>
  <div class="admin-tab">
    <section class="adm-card">
      <h3 class="side-t">
        操作日志 <span class="pill">{{ total }}</span>
      </h3>
      <p class="adm-note adm-note--top">
        审核、改配置、调角色都会自动记一条。正式版落库并按月归档，只追加、不提供清空。
      </p>

      <div class="adm-filters log-filters">
        <label class="adm-field">
          <span>操作类型</span>
          <input v-model="action" placeholder="如 admin.setting.updated" @keydown.enter="applyFilters" />
        </label>
        <label class="adm-field">
          <span>操作人 ID</span>
          <input v-model="actor" placeholder="成员 UUID" @keydown.enter="applyFilters" />
        </label>
        <label class="adm-field">
          <span>开始时间</span>
          <input v-model="from" type="datetime-local" />
        </label>
        <label class="adm-field">
          <span>结束时间</span>
          <input v-model="to" type="datetime-local" />
        </label>
        <div class="adm-filters__actions">
          <BaseButton variant="ghost" size="sm" @click="clearFilters">重置</BaseButton>
          <BaseButton variant="soft" size="sm" @click="applyFilters">
            <BaseIcon name="filter" :size="14" />筛选
          </BaseButton>
        </div>
      </div>

      <div v-if="list.loading.value" class="log-table">
        <div v-for="i in 8" :key="i" class="adm-skeleton-row"></div>
      </div>

      <BaseEmpty
        v-else-if="list.error.value"
        title="日志加载失败"
        :desc="errorText(list.error.value, '请稍后重试')"
        icon="info"
      >
        <BaseButton variant="ghost" size="sm" @click="applyFilters">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>

      <BaseEmpty
        v-else-if="list.items.value.length === 0"
        title="还没有记录"
        desc="做过一次审核或改过一次配置，这里就会出现一条"
        icon="clock"
      />

      <template v-else>
        <div class="log-table">
          <div v-for="log in list.items.value" :key="log.id" class="log-item">
            <button
              class="log-row log-row--btn"
              type="button"
              :aria-expanded="expandedId === log.id"
              @click="toggleDetail(log)"
            >
              <span class="log-t">{{ formatLogTime(log.createdAt) }}</span>
              <span class="log-a">{{ log.actor?.name ?? '系统' }}</span>
              <span class="log-act" :title="log.action">{{ auditActionLabel(log.action) }}</span>
              <span class="log-o">
                {{ log.targetLabel ?? log.targetType ?? '—' }}
                <i v-if="noteOf(log)" class="log-n">{{ noteOf(log) }}</i>
              </span>
            </button>
            <div v-if="expandedId === log.id" class="adm-detail">
              <dl>
                <dt>操作码</dt>
                <dd>{{ log.action }}</dd>
                <dt>请求 ID</dt>
                <dd>{{ log.requestId || '—' }}</dd>
                <dt>IP / 设备</dt>
                <dd>{{ log.ip || '—' }}<template v-if="log.ua"> · {{ log.ua }}</template></dd>
              </dl>
              <div class="log-detail-grid">
                <div>
                  <span class="adm-muted adm-sm">变更前</span>
                  <pre>{{ jsonText(log.before) }}</pre>
                </div>
                <div>
                  <span class="adm-muted adm-sm">变更后</span>
                  <pre>{{ jsonText(log.after) }}</pre>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div v-if="list.hasMore.value" class="adm-more">
          <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
            加载更多
          </BaseButton>
        </div>
      </template>
    </section>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
<style scoped>
.log-filters {
  margin-top: 12px;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--line-soft);
}
.log-filters .adm-field {
  flex: 1 1 160px;
}
.log-item {
  border-bottom: 1px dashed var(--line-soft);
}
.log-item:last-child {
  border-bottom: none;
}
.log-item .log-row {
  border-bottom: none;
}
.log-row--btn {
  color: inherit;
  font-size: 12px;
}
.log-detail-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}
@media (max-width: 700px) {
  .log-detail-grid {
    grid-template-columns: 1fr;
  }
}
</style>
