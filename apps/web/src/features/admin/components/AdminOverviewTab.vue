<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { auditActionLabel, errorText, formatLogTime } from '../constants';
import { fetchAdminMetrics, type AdminMetrics } from '../api';

const metrics = ref<AdminMetrics | null>(null);
const loading = ref(true);
const error = ref('');

const kpis = computed(() => {
  const k = metrics.value?.kpis;
  return [
    { label: '成员', value: k?.members ?? 0, unit: '人', hot: false },
    { label: '近 7 天新帖', value: k?.newPosts ?? 0, unit: '条', hot: false },
    { label: '待审核', value: k?.pendingReviews ?? 0, unit: '条', hot: (k?.pendingReviews ?? 0) > 0 },
    { label: '互动总量', value: k?.interactions ?? 0, unit: '次', hot: false },
  ];
});

const recentLogs = computed(() => metrics.value?.recentActions.slice(0, 5) ?? []);

async function load() {
  loading.value = true;
  error.value = '';
  try {
    metrics.value = await fetchAdminMetrics('7d');
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : errorText(e, '概览加载失败，请稍后重试');
  } finally {
    loading.value = false;
  }
}

onMounted(load);
</script>

<template>
  <div class="admin-tab">
    <template v-if="loading">
      <div class="adm-kpi">
        <div v-for="i in 4" :key="i" class="kpi">
          <span>加载中</span>
          <b>—</b>
        </div>
      </div>
      <div class="adm-grid">
        <div class="adm-card">
          <div v-for="i in 4" :key="i" class="adm-skeleton-row"></div>
        </div>
        <div class="adm-card">
          <div v-for="i in 5" :key="i" class="adm-skeleton-row"></div>
        </div>
      </div>
    </template>

    <div v-else-if="error" class="adm-card">
      <BaseEmpty title="概览加载失败" :desc="error" icon="info">
        <BaseButton variant="ghost" size="sm" @click="load">
          <BaseIcon name="refresh" :size="14" />重试
        </BaseButton>
      </BaseEmpty>
    </div>

    <template v-else-if="metrics">
      <section class="adm-kpi" aria-label="关键指标">
        <div v-for="kpi in kpis" :key="kpi.label" class="kpi">
          <span>{{ kpi.label }}</span>
          <b :class="{ hot: kpi.hot }">{{ kpi.value }}</b>
          <i>{{ kpi.unit }}</i>
        </div>
      </section>

      <div class="adm-grid">
        <section class="adm-card">
          <h3 class="side-t">
            待办
            <span v-if="metrics.todos.length" class="pill warn">{{ metrics.todos.length }}</span>
          </h3>
          <div v-if="metrics.todos.length" class="todo-list">
            <router-link
              v-for="todo in metrics.todos"
              :key="todo.key"
              class="todo-item"
              :to="todo.link"
            >
              <span class="todo-n">{{ todo.count }}</span>
              <span class="todo-b">
                <b>{{ todo.title }}</b>
                <i>{{ todo.desc }}</i>
              </span>
              <span class="todo-go"><BaseIcon name="chevronRight" :size="14" /></span>
            </router-link>
          </div>
          <p v-else class="adm-muted adm-sm">今天没有待办，队列是干净的。</p>
        </section>

        <section class="adm-card">
          <h3 class="side-t">当前策略</h3>
          <div class="state-list">
            <div v-for="policy in metrics.policies" :key="policy.key" class="state-row">
              <span>{{ policy.label }}</span>
              <span class="pill" :class="{ ok: policy.status === 'on' }">{{ policy.value }}</span>
            </div>
          </div>
          <p class="adm-note">这些开关都在左侧页签里改，保存后前台立刻生效，不需要发版。</p>
        </section>
      </div>

      <section class="adm-card adm-card--mt">
        <h3 class="side-t">
          最近操作
          <router-link class="more" to="/admin/logs">
            全部 <BaseIcon name="chevronRight" :size="14" />
          </router-link>
        </h3>
        <div v-if="recentLogs.length" class="log-table">
          <div v-for="log in recentLogs" :key="log.id" class="log-row">
            <span class="log-t">{{ formatLogTime(log.createdAt) }}</span>
            <span class="log-a">{{ log.actorName }}</span>
            <span class="log-act" :title="log.action">{{ auditActionLabel(log.action) }}</span>
            <span class="log-o">{{ log.targetLabel ?? log.targetType ?? '—' }}</span>
          </div>
        </div>
        <p v-else class="adm-muted adm-sm">还没有操作记录</p>
      </section>
    </template>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
