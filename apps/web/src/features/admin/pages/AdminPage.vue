<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Permission } from '@bd/shared';
import { usePermission } from '@/composables/usePermission';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import type { AdminTabKey } from '../api';
import { fetchAdminReviews } from '../api';
import AdminOverviewTab from '../components/AdminOverviewTab.vue';
import AdminReviewTab from '../components/AdminReviewTab.vue';
import AdminHomeTab from '../components/AdminHomeTab.vue';
import AdminCareTab from '../components/AdminCareTab.vue';
import AdminHonorTab from '../components/AdminHonorTab.vue';
import AdminMembersTab from '../components/AdminMembersTab.vue';
import AdminLogsTab from '../components/AdminLogsTab.vue';

interface AdminTabDef {
  key: AdminTabKey;
  label: string;
  permission: Permission;
}

const TABS: AdminTabDef[] = [
  { key: 'overview', label: '概览', permission: 'admin.overview.read' },
  { key: 'review', label: '内容审核', permission: 'admin.review.read' },
  { key: 'home', label: '首页运营', permission: 'admin.settings.read' },
  { key: 'care', label: '关怀与年陈', permission: 'admin.settings.read' },
  { key: 'honor', label: '荣誉评选', permission: 'admin.settings.read' },
  { key: 'members', label: '成员与权限', permission: 'admin.members.read' },
  { key: 'logs', label: '操作日志', permission: 'admin.audit.read' },
];

const SHORT_DESC = '审核内容、配置首页、管理成员与评选。';
const LONG_DESC = '这里是运营视角：谁在发、发了什么、首页推什么、关怀怎么配。改完即生效。';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();

const pendingCount = ref(0);

const hasBackstage = computed(() =>
  TABS.some((tab) => can(tab.permission)),
);

const requestedTab = computed(() =>
  typeof route.params.tab === 'string' ? route.params.tab : '',
);

const activeTab = computed<AdminTabKey | null>(() => {
  const matched = TABS.find((tab) => tab.key === requestedTab.value);
  return matched ? matched.key : null;
});

const activeDef = computed(() => TABS.find((tab) => tab.key === activeTab.value) ?? null);
const activeLocked = computed(() => !!activeDef.value && !can(activeDef.value.permission));
const showLocked = computed(() => hasBackstage.value && activeLocked.value);

const headerDesc = computed(() =>
  !hasBackstage.value || showLocked.value ? SHORT_DESC : LONG_DESC,
);

function isLocked(tab: AdminTabDef): boolean {
  return !can(tab.permission);
}

function goTab(key: AdminTabKey) {
  if (key === activeTab.value) return;
  void router.replace(`/admin/${key}`);
}

async function refreshPendingCount() {
  if (!can('admin.review.read')) return;
  try {
    const page = await fetchAdminReviews({ status: 'pending', limit: 1 });
    pendingCount.value = page.statusCounts?.pending ?? page.total ?? page.items.length;
  } catch {
    // 角标属于增强信息，失败不打断页面。
  }
}

function onReviewCount(count: number) {
  pendingCount.value = count;
}

watch(
  requestedTab,
  (tab) => {
    if (!TABS.some((item) => item.key === tab)) {
      void router.replace('/admin/overview');
    }
  },
  { immediate: true },
);

onMounted(refreshPendingCount);
</script>

<template>
  <div class="admin-page">
    <header class="adm-head">
      <div>
        <h1>管理后台</h1>
        <p>{{ headerDesc }}</p>
      </div>
    </header>

    <template v-if="!hasBackstage">
      <BaseEmpty
        title="当前身份没有后台权限"
        desc="审核员可以处理内容审核，配置类页面请找管理员"
        icon="lock"
      />
    </template>

    <template v-else>
      <nav class="adm-tabs" aria-label="管理后台页签">
        <button
          v-for="tab in TABS"
          :key="tab.key"
          type="button"
          class="adm-tab"
          :class="{ on: activeTab === tab.key, locked: isLocked(tab) }"
          :aria-current="activeTab === tab.key ? 'page' : undefined"
          @click="goTab(tab.key)"
        >
          {{ tab.label }}
          <i v-if="tab.key === 'review' && pendingCount > 0" class="adm-badge">{{ pendingCount }}</i>
          <template v-if="isLocked(tab)"> ·锁</template>
        </button>
      </nav>

      <BaseEmpty
        v-if="showLocked"
        title="这部分需要管理员权限"
        desc="审核员可以处理内容审核，配置类页面请找管理员"
        icon="lock"
      />

      <template v-else-if="activeTab === 'overview'">
        <AdminOverviewTab />
      </template>
      <template v-else-if="activeTab === 'review'">
        <AdminReviewTab @pending-count="onReviewCount" />
      </template>
      <AdminHomeTab v-else-if="activeTab === 'home'" />
      <AdminCareTab v-else-if="activeTab === 'care'" />
      <AdminHonorTab v-else-if="activeTab === 'honor'" />
      <AdminMembersTab v-else-if="activeTab === 'members'" />
      <AdminLogsTab v-else-if="activeTab === 'logs'" />
    </template>
  </div>
</template>

<style scoped src="../admin-ui.css"></style>
