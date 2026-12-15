<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Permission } from '@bd/shared';
import { usePermission } from '@/composables/usePermission';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseTabs from '@/components/base/BaseTabs.vue';
import type { AdminTabKey } from '../api';
import AdminOverviewTab from '../components/AdminOverviewTab.vue';
import AdminReviewTab from '../components/AdminReviewTab.vue';
import AdminSettingsTab from '../components/AdminSettingsTab.vue';
import AdminMembersTab from '../components/AdminMembersTab.vue';
import AdminLogsTab from '../components/AdminLogsTab.vue';
import ReviewPage from '@/features/forum/pages/ReviewPage.vue';

interface AdminTabDef {
  key: AdminTabKey;
  label: string;
  permission: Permission;
}

const TABS: AdminTabDef[] = [
  { key: 'overview', label: '概览', permission: 'admin.overview.read' },
  { key: 'review', label: '内容审核', permission: 'admin.review.read' },
  { key: 'home', label: '首页运营', permission: 'admin.settings.read' },
  { key: 'care', label: '关怀运营', permission: 'admin.settings.read' },
  { key: 'honor', label: '荣誉运营', permission: 'admin.settings.read' },
  { key: 'ai', label: 'AI 助手', permission: 'admin.settings.read' },
  { key: 'members', label: '成员与角色', permission: 'admin.members.read' },
  { key: 'logs', label: '审计日志', permission: 'admin.audit.read' },
];

const route = useRoute();
const router = useRouter();
const { can } = usePermission();

const visibleTabs = computed(() => TABS.filter((tab) => can(tab.permission)));

const requestedTab = computed(() =>
  typeof route.params.tab === 'string' ? route.params.tab : '',
);

const activeTab = computed<AdminTabKey>(() => {
  const matched = visibleTabs.value.find((tab) => tab.key === requestedTab.value);
  if (matched) return matched.key;
  return visibleTabs.value[0]?.key ?? 'overview';
});

const tabItems = computed(() =>
  visibleTabs.value.map((tab) => ({ key: tab.key, label: tab.label })),
);

function goTab(key: string) {
  if (key === activeTab.value) return;
  void router.replace(`/admin/${key}`);
}

watch(
  activeTab,
  (key) => {
    if (!visibleTabs.value.some((tab) => tab.key === key)) return;
    if (route.params.tab !== key) void router.replace(`/admin/${key}`);
  },
  { immediate: true },
);
</script>

<template>
  <div class="admin-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">管理后台 · 运营中枢</p>
        <h1 class="page-title">管理后台</h1>
        <p class="page-desc">运营配置、审核队列、成员角色与审计日志集中在此。</p>
      </div>
      <div class="page-head__actions">
        <router-link
          v-if="can('admin.review.read') && activeTab !== 'review'"
          class="btn btn--ghost"
          to="/admin/review"
        >
          进入审核队列
        </router-link>
      </div>
    </header>

    <BaseTabs
      v-if="tabItems.length"
      :model-value="activeTab"
      :items="tabItems"
      aria-label="管理后台页签"
      @update:model-value="goTab"
    />

    <section v-if="!visibleTabs.length" class="admin-panel">
      <BaseEmpty title="没有可访问的后台页签" desc="当前账号缺少管理后台相关权限，请联系管理员。" icon="lock" />
    </section>

    <template v-else>
      <AdminOverviewTab v-if="activeTab === 'overview'" />
      <template v-else-if="activeTab === 'review'">
        <AdminReviewTab />
        <ReviewPage embedded />
      </template>
      <AdminSettingsTab v-else-if="activeTab === 'home'" area="home" />
      <AdminSettingsTab v-else-if="activeTab === 'care'" area="care" />
      <AdminSettingsTab v-else-if="activeTab === 'honor'" area="honor" />
      <AdminSettingsTab v-else-if="activeTab === 'ai'" area="ai" />
      <AdminMembersTab v-else-if="activeTab === 'members'" />
      <AdminLogsTab v-else-if="activeTab === 'logs'" />
    </template>
  </div>
</template>

<style scoped>
.admin-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.admin-panel {
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  box-shadow: var(--sh-1);
  padding: 18px;
}
</style>
