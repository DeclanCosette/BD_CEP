<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import AppCard from '../components/AppCard.vue';
import AppFormModal from '../components/AppFormModal.vue';
import {
  STATUS_LABELS,
  fetchAdminApps,
  fetchAppDetail,
  fetchApps,
  type AppAdminItem,
  type AppDetail,
  type AppItem,
} from '../api';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const toast = useToast();

const canManage = computed(() => can('apps.manage'));
const typeFilter = ref<string | null>(typeof route.query.type === 'string' ? route.query.type : null);
const mountedCount = ref<number | null>(null);
const totalCount = ref<number | null>(null);
const appTypes = ref<string[]>([]);

const list = useInfiniteList<AppItem>(async (cursor) => {
  const page = await fetchApps(typeFilter.value, cursor);
  mountedCount.value = page.mountedCount;
  appTypes.value = page.types;
  if (typeof page.total === 'number') totalCount.value = page.total;
  return page;
});

watch(typeFilter, () => {
  syncQuery();
  void list.reload();
});

const total = computed(() => totalCount.value ?? list.items.value.length);

// ---------------- 详情 / 内嵌提示 ----------------

const detailOpen = ref(false);
const detail = ref<AppDetail | null>(null);
const detailLoading = ref(false);

const detailTitle = computed(() => {
  if (!detail.value) return '应用详情';
  return detail.value.mountType === 'iframe' ? '内嵌应用' : '应用详情';
});

const detailHint = computed(() => {
  if (!detail.value) return '';
  if (detail.value.mountType === 'iframe') {
    return '该应用以内嵌方式挂载。出于安全与登录态考虑，建议在新窗口中打开，平台会带上你的身份信息。';
  }
  return '该应用以独立页面挂载，点击下方按钮进入。';
});

function enterDetail() {
  if (!detail.value?.entryUrl) return;
  if (detail.value.mountType === 'internal' && detail.value.entryUrl.startsWith('/')) {
    void router.push(detail.value.entryUrl);
    return;
  }
  window.open(detail.value.entryUrl, '_blank', 'noopener,noreferrer');
}

async function openApp(app: AppItem) {
  if (!app.canEnter || !app.entryUrl) return;
  if (app.mountType === 'internal') {
    if (app.entryUrl.startsWith('/') && !app.entryUrl.startsWith('//')) {
      void router.push(app.entryUrl);
    } else {
      window.open(app.entryUrl, '_blank', 'noopener,noreferrer');
    }
    return;
  }
  if (app.mountType === 'external') {
    window.open(app.entryUrl, '_blank', 'noopener,noreferrer');
    return;
  }
  detail.value = app as AppDetail;
  detailOpen.value = true;
  try {
    detailLoading.value = true;
    detail.value = await fetchAppDetail(app.id);
  } catch {
    /* 列表数据足够展示提示，详情失败不阻断 */
  } finally {
    detailLoading.value = false;
  }
}


async function loadRouteDetail() {
  const paramId = typeof route.params.id === 'string' ? route.params.id : '';
  const focus = typeof route.query.focus === 'string' ? route.query.focus : '';
  const id = paramId || focus;
  if (!id) return;
  detailOpen.value = true;
  detailLoading.value = true;
  detail.value = null;
  try {
    detail.value = await fetchAppDetail(id);
  } catch {
    toast.error('应用不存在或已下线');
    detailOpen.value = false;
  } finally {
    detailLoading.value = false;
  }
}

watch(
  () => `${String(route.params.id ?? '')}|${String(route.query.focus ?? '')}`,
  () => void loadRouteDetail(),
  { immediate: true },
);

watch(detailOpen, (value) => {
  if (value) return;
  if (typeof route.params.id === 'string') {
    void router.replace({ path: '/apps', query: route.query });
  } else if (typeof route.query.focus === 'string') {
    const query = { ...route.query };
    delete query.focus;
    void router.replace({ path: '/apps', query });
  }
});

// ---------------- 管理端 ----------------

const manageOpen = ref(false);
const manageList = ref<AppAdminItem[]>([]);
const manageLoading = ref(false);
const manageError = ref(false);
const formOpen = ref(false);
const editing = ref<AppAdminItem | null>(null);

async function loadManage() {
  manageLoading.value = true;
  manageError.value = false;
  try {
    const page = await fetchAdminApps();
    manageList.value = page.items;
  } catch {
    manageError.value = true;
  } finally {
    manageLoading.value = false;
  }
}

function openManage() {
  manageOpen.value = true;
  void loadManage();
}

function startCreate() {
  editing.value = null;
  formOpen.value = true;
}

function startEdit(app: AppAdminItem) {
  editing.value = app;
  formOpen.value = true;
}

function onSaved() {
  toast.success(editing.value ? '应用已更新' : '应用已创建');
  if (manageOpen.value) void loadManage();
  void list.reload();
}

function syncQuery() {
  const query = { ...route.query };
  delete query.status;
  if (typeFilter.value) query.type = typeFilter.value;
  else delete query.type;
  void router.replace({ path: route.path, query });
}

function pickType(type: string | null) {
  typeFilter.value = type;
}
</script>

<template>
  <div>
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">玩与学 · 应用中心</p>
        <h1 class="page-title">应用中心</h1>
        <p class="page-desc">
          查看并进入你有权使用的应用。
          <template v-if="mountedCount !== null">目前共 {{ mountedCount }} 个。</template>
        </p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canManage" variant="ghost" @click="openManage">
          <BaseIcon name="admin" :size="15" />
          管理应用
        </BaseButton>
      </div>
    </header>

    <div class="toolbar">
      <p v-if="!list.loading.value && !list.error.value" class="apps-count">共 {{ total }} 个应用</p>
    </div>

    <div v-if="appTypes.length > 1" class="type-bar" role="group" aria-label="应用类型筛选">
      <button
        type="button"
        class="type-chip"
        :class="{ 'is-active': typeFilter === null }"
        @click="pickType(null)"
      >
        全部类型
      </button>
      <button
        v-for="type in appTypes"
        :key="type"
        type="button"
        class="type-chip"
        :class="{ 'is-active': typeFilter === type }"
        @click="pickType(type)"
      >
        {{ type }}
      </button>
    </div>

    <div v-if="list.loading.value" class="apps-grid" aria-busy="true">
      <div v-for="i in 4" :key="i" class="card card--pad apps-skeleton">
        <div class="row" style="gap: 13px">
          <BaseSkeleton width="46px" height="46px" rounded="12px" />
          <div style="flex: 1">
            <BaseSkeleton width="42%" height="11px" />
            <BaseSkeleton width="66%" height="15px" />
          </div>
        </div>
        <BaseSkeleton :count="3" height="11px" />
      </div>
    </div>

    <div v-else-if="list.error.value" class="card card--pad">
      <BaseEmpty title="应用列表加载失败" desc="请检查网络后重试" icon="info">
        <BaseButton variant="ghost" @click="list.reload()">重新加载</BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="list.items.value.length === 0" class="card card--pad">
      <BaseEmpty
        title="暂无可用的应用"
        desc="当前没有你有权使用的应用，如需接入请联系管理员。"
        icon="app"
      />
    </div>

    <template v-else>
      <div class="apps-grid">
        <AppCard v-for="app in list.items.value" :key="app.id" :app="app" @open="openApp" />
      </div>
      <div v-if="list.hasMore.value" class="apps-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
          加载更多
        </BaseButton>
      </div>
    </template>

    <!-- 应用详情 / iframe 内嵌提示 -->
    <BaseModal v-model:open="detailOpen" :title="detailTitle" labelled-by="app-detail-title">
      <div v-if="detailLoading" class="stack">
        <BaseSkeleton width="60%" height="16px" />
        <BaseSkeleton :count="3" height="12px" />
      </div>
      <div v-else-if="detail" class="app-detail">
        <div class="app-detail__head">
          <span class="app-detail__icon" aria-hidden="true">
            <img v-if="detail.iconUrl" :src="detail.iconUrl" :alt="''" />
            <BaseIcon v-else name="app" :size="22" />
          </span>
          <div>
            <p class="app-type">{{ detail.type }}</p>
            <h3 class="app-detail__name">{{ detail.name }}</h3>
          </div>
        </div>
        <p class="app-detail__desc">{{ detail.description }}</p>
        <p class="app-detail__hint">{{ detailHint }}</p>
        <p v-if="detail.offlineNotice" class="app-detail__notice">{{ detail.offlineNotice }}</p>
      </div>
      <div v-else class="empty">
        <p class="empty__title">应用不存在或已下线</p>
      </div>

      <template #footer>
        <BaseButton variant="ghost" @click="detailOpen = false">关闭</BaseButton>
        <BaseButton v-if="detail?.entryUrl" variant="primary" @click="enterDetail">
          进入应用
          <BaseIcon name="arrowRight" :size="14" />
        </BaseButton>
      </template>
    </BaseModal>

    <!-- 管理端 -->
    <BaseModal v-model:open="manageOpen" title="应用管理" size="lg" labelled-by="app-manage-title">
      <div class="manage-head">
        <p class="manage-head__hint">登记应用、配置入口与授权；下线应用保留归档说明，列表不再展示。</p>
        <BaseButton variant="primary" size="sm" @click="startCreate">
          <BaseIcon name="plus" :size="14" />
          新建应用
        </BaseButton>
      </div>

      <div v-if="manageLoading" class="stack">
        <BaseSkeleton :count="5" height="34px" />
      </div>
      <div v-else-if="manageError" class="empty">
        <p class="empty__title">管理列表加载失败</p>
        <BaseButton variant="ghost" @click="loadManage">重试</BaseButton>
      </div>
      <div v-else-if="manageList.length === 0" class="empty">
        <p class="empty__title">还没有登记应用</p>
      </div>
      <ul v-else class="manage-list">
        <li v-for="app in manageList" :key="app.id" class="manage-row">
          <div class="manage-row__main">
            <div class="manage-row__title">
              <span class="manage-row__name">{{ app.name }}</span>
              <span class="chip" :class="`manage-row__status--${app.status}`">
                {{ STATUS_LABELS[app.status] }}
              </span>
            </div>
            <p class="manage-row__meta">
              {{ app.type }} · {{ app.slug }}
              <template v-if="app.grants.length"> · 授权 {{ app.grants.length }} 条</template>
              <template v-else> · 全员</template>
            </p>
          </div>
          <BaseButton size="sm" variant="ghost" @click="startEdit(app)">
            <BaseIcon name="edit" :size="13" />
            编辑
          </BaseButton>
        </li>
      </ul>
    </BaseModal>

    <AppFormModal v-model:open="formOpen" :app="editing" @saved="onSaved" />
  </div>
</template>

<style scoped>
.apps-count {
  font-size: 12px;
  color: var(--ink-3);
}

.type-bar {
  display: flex;
  align-items: center;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.type-chip {
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.type-chip:hover {
  border-color: var(--sand-3);
  color: var(--ink);
}

.type-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}

.apps-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 18px;
}

.apps-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.apps-more {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.app-type {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: var(--ink-3);
  text-transform: uppercase;
}

.app-detail {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.app-detail__head {
  display: flex;
  align-items: center;
  gap: 13px;
}

.app-detail__icon {
  width: 46px;
  height: 46px;
  display: grid;
  place-items: center;
  border-radius: 12px;
  background: var(--accent-soft);
  color: var(--accent-d);
  overflow: hidden;
  flex: 0 0 auto;
}

.app-detail__icon img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.app-detail__name {
  font-size: 18px;
  margin-top: 2px;
}

.app-detail__desc {
  font-size: 13.5px;
  line-height: 1.8;
  color: var(--ink-2);
}

.app-detail__hint {
  font-size: 12px;
  line-height: 1.75;
  color: var(--ink-3);
  background: var(--sand);
  border-radius: 9px;
  padding: 10px 12px;
}

.app-detail__notice {
  font-size: 12px;
  color: var(--warn-text);
  background: var(--gold-soft);
  border-radius: 9px;
  padding: 9px 12px;
}

.manage-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  margin-bottom: 14px;
}

.manage-head__hint {
  font-size: 12.5px;
  color: var(--ink-3);
  line-height: 1.7;
  max-width: 440px;
}

.manage-list {
  display: flex;
  flex-direction: column;
}

.manage-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 2px;
  border-bottom: 1px solid var(--line-soft);
}

.manage-row:last-child {
  border-bottom: 0;
}

.manage-row__main {
  min-width: 0;
}

.manage-row__title {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.manage-row__name {
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
}

.manage-row__meta {
  margin-top: 4px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.manage-row__status--mounted {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.manage-row__status--available {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.manage-row__status--planned,
.manage-row__status--offline {
  background: var(--sand);
  color: var(--ink-3);
}

@media (max-width: 980px) {
  .apps-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 700px) {
  .apps-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .manage-head {
    flex-direction: column;
  }
}
</style>
