<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { useUiStore } from '@/stores/ui';
import { useBadgeStore } from '@/stores/badge';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const ui = useUiStore();
const badge = useBadgeStore();

const q = ref('');
const menuOpen = ref(false);
const root = ref<HTMLElement | null>(null);

const title = computed(() => (route.meta.title as string | undefined) ?? '');
const isAdmin = computed(() => session.user?.role === 'admin');

watch(
  () => route.query.q,
  (value) => {
    q.value = typeof value === 'string' ? value : '';
  },
  { immediate: true },
);

function submitSearch() {
  const text = q.value.trim();
  if (!text) return;
  router.push({ path: '/search', query: { q: text } });
}

function onDocumentClick(event: MouseEvent) {
  if (!root.value?.contains(event.target as Node)) menuOpen.value = false;
}

onMounted(() => document.addEventListener('click', onDocumentClick));
onBeforeUnmount(() => document.removeEventListener('click', onDocumentClick));

async function logout() {
  menuOpen.value = false;
  await session.logout();
  router.push('/login');
}
</script>

<template>
  <header class="topbar">
    <button class="topbar__icon-btn topbar__menu" type="button" aria-label="打开导航" @click="ui.openDrawer()">
      <BaseIcon name="menu" :size="20" />
    </button>

    <span class="topbar__crumb">{{ title || '桃花岛社区' }}</span>

    <form class="topbar__search" role="search" @submit.prevent="submitSearch">
      <BaseIcon name="search" :size="16" />
      <input v-model="q" type="search" placeholder="搜索新闻、论坛、知识库…" aria-label="站内搜索" />
      <span class="search-hint chip">⌘K</span>
    </form>

    <div class="topbar__actions">
      <router-link class="topbar__icon-btn" to="/notifications" aria-label="通知">
        <BaseIcon name="bell" :size="19" />
        <span v-if="badge.unread > 0" class="topbar__badge">{{ badge.unreadLabel }}</span>
      </router-link>

      <div ref="root" class="topbar__user-wrap">
        <button class="topbar__user" type="button" :aria-expanded="menuOpen" @click.stop="menuOpen = !menuOpen">
          <BaseAvatar :name="session.user?.name" size="sm" :seed="session.user?.id" />
          <span class="topbar__user-name">{{ session.user?.name ?? '未登录' }}</span>
        </button>

        <div v-if="menuOpen" class="user-menu" role="menu">
          <div class="user-menu__head">
            <p class="user-menu__name">{{ session.user?.name }}</p>
            <p class="user-menu__meta">{{ session.user?.deptName }} · {{ session.user?.title }}</p>          </div>
          <router-link class="user-menu__item" to="/points" role="menuitem" @click="menuOpen = false">
            <BaseIcon name="points" :size="16" /> 我的积分
          </router-link>
          <router-link class="user-menu__item" to="/notifications" role="menuitem" @click="menuOpen = false">
            <BaseIcon name="bell" :size="16" /> 通知中心
          </router-link>
          <router-link v-if="isAdmin" class="user-menu__item" to="/admin/overview" role="menuitem" @click="menuOpen = false">
            <BaseIcon name="admin" :size="16" /> 管理后台
          </router-link>
          <button class="user-menu__item user-menu__item--danger" type="button" role="menuitem" @click="logout">
            <BaseIcon name="logout" :size="16" /> 退出登录
          </button>
        </div>
      </div>
    </div>
  </header>
</template>

<style scoped>
.topbar__user-wrap {
  position: relative;
}

.user-menu {
  position: absolute;
  right: 0;
  top: calc(100% + 10px);
  width: 216px;
  padding: 8px;
  background: var(--card);
  border: 1px solid var(--line-soft);
  border-radius: 14px;
  box-shadow: var(--sh-2);
  animation: modal-in 0.16s ease;
}

.user-menu__head {
  padding: 10px 10px 12px;
  border-bottom: 1px solid var(--line-soft);
  margin-bottom: 6px;
}

.user-menu__name {
  font-family: var(--serif);
  font-size: 15px;
}

.user-menu__meta {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.user-menu__item {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  padding: 9px 10px;
  border-radius: 9px;
  font-size: 13.5px;
  color: var(--ink-2);
  text-align: left;
}

.user-menu__item:hover {
  background: var(--sand);
  color: var(--ink);
}

.user-menu__item--danger {
  color: var(--bad-text);
}

.user-menu__item--danger:hover {
  background: #FBEAE4;
}
</style>
