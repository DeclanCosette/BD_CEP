<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTabs from '@/components/base/BaseTabs.vue';
import BasePill from '@/components/base/BasePill.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { ApiError } from '@/api/client';
import { useToast } from '@/composables/useToast';
import { usePermission } from '@/composables/usePermission';
import { useBadgeStore } from '@/stores/badge';
import {
  deleteNotification,
  fetchNotifications,
  fetchUnreadCount,
  markAllNotificationsRead,
  markNotificationRead,
} from '../api';
import { NOTIFICATION_TYPE_GROUPS } from '../meta';
import NotificationRow from '../components/NotificationRow.vue';
import NotificationPreferences from '../components/NotificationPreferences.vue';
import type { NotificationItem } from '../types';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const badge = useBadgeStore();
const { can } = usePermission();

const canRead = computed(() => can('notifications.read'));

const items = ref<NotificationItem[]>([]);
const nextCursor = ref<string | null>(null);
const total = ref<number | undefined>(undefined);
const unreadCount = ref(0);
const loading = ref(true);
const loadingMore = ref(false);
const markingAll = ref(false);
const error = ref(false);

const tab = ref<'all' | 'unread'>(route.query.unread === '1' ? 'unread' : 'all');
const typeFilter = ref<string>(typeof route.query.type === 'string' ? route.query.type : '');

const tabs = computed(() => [
  { key: 'all', label: '全部', count: total.value },
  { key: 'unread', label: '未读', count: unreadCount.value || undefined },
]);

const activeGroupLabel = computed(() => {
  if (!typeFilter.value) return '';
  const group = NOTIFICATION_TYPE_GROUPS.find((g) => g.key === typeFilter.value);
  return group?.label ?? '';
});

function syncBadge(value: number) {
  unreadCount.value = value;
  badge.setUnread(value);
}

async function load(reset = true) {
  if (reset) {
    loading.value = true;
    error.value = false;
    items.value = [];
    nextCursor.value = null;
  } else {
    if (!nextCursor.value || loadingMore.value) return;
    loadingMore.value = true;
  }

  try {
    const page = await fetchNotifications({
      unread: tab.value === 'unread',
      type: typeFilter.value ? groupTypes(typeFilter.value) : undefined,
      cursor: reset ? undefined : nextCursor.value ?? undefined,
      limit: 20,
    });
    items.value = reset ? page.items : [...items.value, ...page.items];
    nextCursor.value = page.nextCursor;
    if (reset) total.value = page.total;
    syncBadge(page.unreadCount);
  } catch {
    error.value = true;
    if (reset) toast.error('通知加载失败，请稍后重试');
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function groupTypes(groupKey: string): string {
  const group = NOTIFICATION_TYPE_GROUPS.find((g) => g.key === groupKey);
  return group ? group.types.join(',') : '';
}

async function refreshUnread() {
  try {
    const result = await fetchUnreadCount();
    syncBadge(result.unreadCount);
  } catch {
    /* 未读数失败不阻断页面 */
  }
}

watch(tab, () => {
  const query = { ...route.query };
  if (tab.value === 'unread') query.unread = '1';
  else delete query.unread;
  void router.replace({ query });
  void load(true);
});

function selectType(groupKey: string) {
  typeFilter.value = typeFilter.value === groupKey ? '' : groupKey;
  const query = { ...route.query };
  if (typeFilter.value) query.type = typeFilter.value;
  else delete query.type;
  void router.replace({ query });
  void load(true);
}

function isSafeLink(link: string): boolean {
  return !!link && link.startsWith('/') && !link.startsWith('//') && !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(link);
}

function resetFilters() {
  const tabChanged = tab.value !== 'all';
  typeFilter.value = '';
  tab.value = 'all';
  const query = { ...route.query };
  delete query.type;
  delete query.unread;
  void router.replace({ query });
  // tab 变更会触发 watcher 重新加载；仅当 tab 未变时手动加载，避免重复请求。
  if (!tabChanged) void load(true);
}

async function openItem(item: NotificationItem) {
  const wasUnread = !item.readAt;
  if (wasUnread) {
    item.readAt = new Date().toISOString();
    syncBadge(Math.max(0, unreadCount.value - 1));
    try {
      const result = await markNotificationRead(item.id);
      syncBadge(result.unreadCount);
    } catch (e) {
      item.readAt = null;
      syncBadge(unreadCount.value + 1);
      toast.error(e instanceof ApiError ? e.message : '标记已读失败');
      return;
    }
  }

  if (isSafeLink(item.link)) {
    await router.push(item.link);
  }
}

async function markAllRead() {
  if (markingAll.value || unreadCount.value === 0) return;
  markingAll.value = true;
  try {
    const result = await markAllNotificationsRead();
    syncBadge(result.unreadCount);
    const now = result.readAt;
    for (const item of items.value) if (!item.readAt) item.readAt = now;
    toast.success('已全部标记为已读');
    if (tab.value === 'unread') await load(true);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  } finally {
    markingAll.value = false;
  }
}

async function removeItem(item: NotificationItem) {
  try {
    await deleteNotification(item.id);
    items.value = items.value.filter((entry) => entry.id !== item.id);
    if (!item.readAt) syncBadge(Math.max(0, unreadCount.value - 1));
    toast.success('通知已删除');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请稍后重试');
  }
}

onMounted(async () => {
  if (!canRead.value) return;
  await load(true);
  await refreshUnread();
});
</script>

<template>
  <div v-if="!canRead" class="card card--pad">
    <BaseEmpty
      icon="lock"
      title="暂无访问通知的权限"
      desc="如需查看通知，请联系管理员开通 notifications.read 权限。"
    />
  </div>

  <div v-else>
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">桃花岛 · 通知</p>
        <h1 class="page-title">通知</h1>
        <p class="page-desc">
          <template v-if="unreadCount > 0">你有 <strong class="accent">{{ unreadCount }}</strong> 条未读通知。</template>
          <template v-else>所有通知都已读完，安心做手上的事。</template>
        </p>
      </div>
      <div class="page-head__actions">
        <BaseButton
          variant="ghost"
          size="sm"
          :loading="markingAll"
          :disabled="unreadCount === 0"
          @click="markAllRead"
        >
          全部已读
        </BaseButton>
        <BaseButton variant="ghost" size="sm" @click="load(true)">
          <BaseIcon name="refresh" :size="15" /> 刷新
        </BaseButton>
      </div>
    </header>

    <div class="notif-layout">
      <div class="notif-main">
        <div class="notif-toolbar">
          <BaseTabs v-model="tab" :items="tabs" aria-label="通知筛选" />
          <div class="notif-filters" role="group" aria-label="类型筛选">
            <BasePill
              clickable
              :active="!typeFilter"
              @click="selectType('')"
            >
              全部类型
            </BasePill>
            <BasePill
              v-for="group in NOTIFICATION_TYPE_GROUPS"
              :key="group.key"
              clickable
              :active="typeFilter === group.key"
              @click="selectType(group.key)"
            >
              {{ group.label }}
            </BasePill>
          </div>
        </div>

        <div v-if="loading" class="card notif-card">
          <div class="notif-skeleton">
            <div v-for="i in 6" :key="i" class="notif-skeleton__row">
              <BaseSkeleton width="36px" height="36px" rounded="11px" />
              <div class="notif-skeleton__body">
                <BaseSkeleton width="42%" height="13px" />
                <BaseSkeleton width="86%" height="11px" />
              </div>
            </div>
          </div>
        </div>

        <div v-else-if="error" class="card card--pad">
          <BaseEmpty icon="info" title="通知加载失败" desc="网络可能暂时不可用，请稍后重试。">
            <BaseButton size="sm" @click="load(true)">重新加载</BaseButton>
          </BaseEmpty>
        </div>

        <div v-else-if="items.length === 0" class="card card--pad">
          <BaseEmpty
            icon="bell"
            :title="tab === 'unread' ? '没有未读通知' : '还没有通知'"
            :desc="typeFilter ? `「${activeGroupLabel}」分类下暂无通知。` : '有新动态时会在这里提醒你。'"
          >
            <BaseButton v-if="tab === 'unread' || typeFilter" size="sm" variant="ghost" @click="resetFilters">
              查看全部
            </BaseButton>
          </BaseEmpty>
        </div>

        <template v-else>
          <ul class="card notif-list">
            <NotificationRow
              v-for="item in items"
              :key="item.id"
              :item="item"
              @open="openItem"
              @remove="removeItem"
            />
          </ul>

          <div v-if="nextCursor" class="notif-more">
            <BaseButton size="sm" variant="ghost" :loading="loadingMore" @click="load(false)">
              加载更多
            </BaseButton>
          </div>
          <p v-else class="notif-end">没有更多了</p>
        </template>
      </div>

      <aside class="notif-side">
        <NotificationPreferences />
        <div class="notif-tip">
          <p class="notif-tip__title"><BaseIcon name="info" :size="14" /> 小提示</p>
          <p class="notif-tip__text">
            点击通知会自动标记为已读并跳转到对应页面；必达通知（审核结果、采纳等）不可关闭。
          </p>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.notif-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 24px;
  align-items: start;
}

.notif-main {
  min-width: 0;
}

.notif-toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-bottom: 14px;
}

.notif-filters {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
}

.notif-card {
  overflow: hidden;
}

.notif-skeleton {
  padding: 6px 16px;
}

.notif-skeleton__row {
  display: flex;
  gap: 13px;
  padding: 15px 0;
  border-bottom: 1px solid var(--line-soft);
}

.notif-skeleton__row:last-child {
  border-bottom: 0;
}

.notif-skeleton__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding-top: 3px;
}

.notif-list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: hidden;
}

.notif-more {
  display: flex;
  justify-content: center;
  padding: 18px 0 4px;
}

.notif-end {
  text-align: center;
  padding: 18px 0 4px;
  font-size: 12px;
  color: var(--ink-3);
}

.notif-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
  position: sticky;
  top: calc(var(--topbar-h) + 20px);
}

.notif-tip {
  padding: 15px 17px;
  border-radius: var(--r);
  background: var(--sand);
  color: var(--ink-2);
}

.notif-tip__title {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  font-weight: 600;
  margin-bottom: 6px;
}

.notif-tip__text {
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-3);
}

@media (max-width: 980px) {
  .notif-layout {
    grid-template-columns: minmax(0, 1fr);
  }

  .notif-side {
    position: static;
  }
}

@media (max-width: 700px) {
  .notif-toolbar {
    position: sticky;
    top: var(--topbar-h);
    z-index: 5;
    background: var(--bg);
    padding: 8px 0;
    margin-top: -8px;
  }
}
</style>
