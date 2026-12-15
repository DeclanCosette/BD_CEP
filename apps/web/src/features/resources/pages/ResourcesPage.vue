<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BasePill from '@/components/base/BasePill.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { formatDate, relativeTime } from '@/lib/date';
import ResourceCard from '../components/ResourceCard.vue';
import ResourceDetailModal from '../components/ResourceDetailModal.vue';
import ResourceFormModal from '../components/ResourceFormModal.vue';
import {
  fetchMine,
  fetchMyRequests,
  fetchResources,
  type MyRequestItem,
  type MyResourceItem,
  type ResourceDetail,
  type ResourceItem,
  type ResourceKind,
} from '../api';
import {
  KIND_OPTIONS,
  kindLabel,
  requestPillTone,
  requestStatusLabel,
  statusLabel,
  statusPillTone,
} from '../labels';

type Tab = 'all' | 'mine' | 'requests';
type StatusChip = 'all' | 'available' | 'completed';

const route = useRoute();
const router = useRouter();
const { can } = usePermission();

const tab = ref<Tab>('all');
const initialKind = typeof route.query.kind === 'string' ? route.query.kind : 'all';
const kind = ref<'all' | ResourceKind>(
  initialKind === 'gift' ? 'give' : initialKind === 'give' || initialKind === 'borrow' || initialKind === 'swap' ? initialKind : 'all',
);
const statusChip = ref<StatusChip>('all');
const keyword = ref('');
const searchInput = ref('');

const focusId = ref<string | null>(typeof route.query.focus === 'string' ? route.query.focus : null);
const formOpen = ref(false);
const editing = ref<{ id: string; title: string; kind: ResourceKind; description: string; want: string | null; mediaUrl: string | null } | null>(null);

const canCreate = computed(() => can('resources.create'));

const statusFilter = computed(() => (statusChip.value === 'all' ? undefined : statusChip.value));

const list = useInfiniteList<ResourceItem>(
  (cursor) =>
    fetchResources({
      kind: kind.value === 'all' ? undefined : kind.value,
      status: statusFilter.value,
      q: keyword.value || undefined,
      cursor,
      limit: 18,
    }),
  { immediate: false },
);

const mine = useInfiniteList<MyResourceItem>(
  (cursor) => fetchMine({ cursor, limit: 20 }),
  { immediate: false },
);

const myRequests = useInfiniteList<MyRequestItem>(
  (cursor) => fetchMyRequests({ cursor, limit: 20 }),
  { immediate: false },
);

async function refreshAll() {
  if (tab.value === 'all') await list.reload();
  else if (tab.value === 'mine') await mine.reload();
  else await myRequests.reload();
}

watch(
  [tab, kind, statusChip],
  () => {
    if (tab.value === 'all') void list.reload();
    else if (tab.value === 'mine') void mine.reload();
    else void myRequests.reload();
  },
  { immediate: true },
);

// URL 同步：kind / focus
watch(kind, (value) => {
  void router.replace({ query: { ...route.query, kind: value === 'all' ? undefined : value } });
});

watch(
  () => route.query.focus,
  (value) => {
    focusId.value = typeof value === 'string' ? value : null;
  },
);

function openDetail(id: string) {
  focusId.value = id;
  void router.replace({ query: { ...route.query, focus: id } });
}

function closeDetail() {
  focusId.value = null;
  const query = { ...route.query };
  delete query.focus;
  void router.replace({ query });
}

function submitSearch() {
  keyword.value = searchInput.value.trim();
  if (tab.value !== 'all') tab.value = 'all';
  else void list.reload();
}

function openCreate() {
  editing.value = null;
  formOpen.value = true;
}

function openEdit(resource: ResourceDetail) {
  editing.value = {
    id: resource.id,
    title: resource.title,
    kind: resource.kind,
    description: resource.description,
    want: resource.want,
    mediaUrl: resource.media?.url ?? null,
  };
  formOpen.value = true;
  closeDetail();
}

function onSaved() {
  formOpen.value = false;
  void refreshAll();
}
</script>

<template>
  <div class="resources-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">知识与服务 · 资源交换</p>
        <h1 class="page-title">资源交换</h1>
        <p class="page-desc">闲置的、可以借的、想换的。公司内部流转，不涉及交易。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canCreate" variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          发布资源
        </BaseButton>
      </div>
    </header>

    <div class="res-rule">
      <BaseIcon name="info" :size="14" />
      <span>约定：赠出不收钱；借用请按时归还；交换双方自行确认，平台只做信息展示。</span>
    </div>

    <div class="toolbar">
      <div class="toolbar__left">
        <div class="segmented" role="tablist" aria-label="资源视图">
          <button
            type="button"
            class="segmented__item"
            :class="{ 'is-active': tab === 'all' }"
            role="tab"
            :aria-selected="tab === 'all'"
            @click="tab = 'all'"
          >
            全部资源
          </button>
          <button
            type="button"
            class="segmented__item"
            :class="{ 'is-active': tab === 'mine' }"
            role="tab"
            :aria-selected="tab === 'mine'"
            @click="tab = 'mine'"
          >
            我发布的
          </button>
          <button
            type="button"
            class="segmented__item"
            :class="{ 'is-active': tab === 'requests' }"
            role="tab"
            :aria-selected="tab === 'requests'"
            @click="tab = 'requests'"
          >
            我申请的
          </button>
        </div>
      </div>

      <div v-if="tab === 'all'" class="toolbar__right">
        <form class="search" role="search" @submit.prevent="submitSearch">
          <input
            v-model="searchInput"
            class="input search__input"
            type="search"
            placeholder="搜索标题或描述"
            aria-label="搜索资源"
          />
          <BaseButton size="sm" type="submit">搜索</BaseButton>
        </form>
      </div>
    </div>

    <template v-if="tab === 'all'">
      <div class="filter-row">
        <div class="filter-chips" role="group" aria-label="资源类型">
          <button
            v-for="option in KIND_OPTIONS"
            :key="option.value"
            type="button"
            class="chip chip--filter"
            :class="{ 'is-active': kind === option.value }"
            @click="kind = option.value"
          >
            {{ option.label }}
          </button>
        </div>
        <div class="filter-chips" role="group" aria-label="资源状态">
          <button
            type="button"
            class="chip chip--filter"
            :class="{ 'is-active': statusChip === 'all' }"
            @click="statusChip = 'all'"
          >
            全部状态
          </button>
          <button
            type="button"
            class="chip chip--filter"
            :class="{ 'is-active': statusChip === 'available' }"
            @click="statusChip = 'available'"
          >
            可交换
          </button>
          <button
            type="button"
            class="chip chip--filter"
            :class="{ 'is-active': statusChip === 'completed' }"
            @click="statusChip = 'completed'"
          >
            已完成
          </button>
        </div>
      </div>

      <div v-if="list.loading.value" class="grid grid--3">
        <div v-for="i in 6" :key="i" class="skeleton-card">
          <BaseSkeleton height="180px" rounded="0" />
          <div class="skeleton-card__body">
            <BaseSkeleton height="16px" width="70%" />
            <BaseSkeleton height="12px" :count="2" />
          </div>
        </div>
      </div>

      <BaseEmpty
        v-else-if="list.error.value"
        icon="info"
        title="资源加载失败"
        desc="网络似乎不太稳定，稍后再试试。"
      >
        <BaseButton size="sm" @click="list.reload()">重试</BaseButton>
      </BaseEmpty>

      <BaseEmpty
        v-else-if="list.items.value.length === 0"
        icon="resource"
        title="这个分类还没有资源"
        desc="把家里吃灰的闲置发出来，也许正好是同事需要的。"
      >
        <BaseButton v-if="canCreate" variant="primary" @click="openCreate">发布第一件闲置</BaseButton>
      </BaseEmpty>

      <template v-else>
        <div class="grid grid--3 res-grid">
          <ResourceCard
            v-for="item in list.items.value"
            :key="item.id"
            :resource="item"
            @open="openDetail"
          />
        </div>
        <div v-if="list.hasMore.value" class="load-more">
          <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
            加载更多
          </BaseButton>
        </div>
      </template>
    </template>

    <template v-else-if="tab === 'mine'">
      <div v-if="mine.loading.value" class="stack">
        <BaseSkeleton height="72px" :count="3" rounded="12px" />
      </div>
      <BaseEmpty
        v-else-if="mine.items.value.length === 0"
        icon="resource"
        title="还没有发布"
        desc="发布一件闲置，让它被需要的人看见。"
      >
        <BaseButton v-if="canCreate" variant="primary" @click="openCreate">发布资源</BaseButton>
      </BaseEmpty>
      <BaseCard v-else pad>
        <ul class="mine-list">
          <li v-for="item in mine.items.value" :key="item.id" class="mine-row">
            <button type="button" class="mine-row__main" @click="openDetail(item.id)">
              <span class="mine-row__thumb">
                <img v-if="item.media" :src="item.media.url" :alt="item.media.alt || item.title" loading="lazy" />
                <BaseIcon v-else name="image" :size="18" />
              </span>
              <span class="mine-row__body">
                <span class="mine-row__title">{{ item.title }}</span>
                <span class="mine-row__meta">
                  {{ kindLabel(item.kind) }} · {{ formatDate(item.createdAt) }}
                </span>
              </span>
            </button>
            <div class="mine-row__side">
              <BasePill :tone="statusPillTone(item.status)">
                {{ statusLabel(item.status) }}
              </BasePill>
              <span class="mine-row__count">
                {{ item.requestCount }} 人申请<template v-if="item.pendingCount"> · {{ item.pendingCount }} 待确认</template>
              </span>
              <BaseButton size="sm" variant="ghost" @click="openDetail(item.id)">查看</BaseButton>
            </div>
          </li>
        </ul>
        <div v-if="mine.hasMore.value" class="load-more">
          <BaseButton variant="ghost" :loading="mine.loadingMore.value" @click="mine.loadMore()">加载更多</BaseButton>
        </div>
      </BaseCard>
    </template>

    <template v-else>
      <div v-if="myRequests.loading.value" class="stack">
        <BaseSkeleton height="72px" :count="3" rounded="12px" />
      </div>
      <BaseEmpty
        v-else-if="myRequests.items.value.length === 0"
        icon="message"
        title="还没有申请"
        desc="看到合适的资源，点「我想要」就能发起申请。"
      >
        <BaseButton @click="tab = 'all'">去看看资源</BaseButton>
      </BaseEmpty>
      <BaseCard v-else pad>
        <ul class="mine-list">
          <li v-for="item in myRequests.items.value" :key="item.id" class="mine-row">
            <button type="button" class="mine-row__main" @click="item.resource && openDetail(item.resource.id)">
              <span class="mine-row__thumb">
                <img
                  v-if="item.resource?.media"
                  :src="item.resource.media.url"
                  :alt="item.resource.media.alt || item.resource.title"
                  loading="lazy"
                />
                <BaseIcon v-else name="image" :size="18" />
              </span>
              <span class="mine-row__body">
                <span class="mine-row__title">{{ item.resource?.title ?? '资源已删除' }}</span>
                <span class="mine-row__meta">
                  {{ item.resource ? kindLabel(item.resource.kind) : '' }}
                  · 发布于 {{ relativeTime(item.createdAt) }}
                  <template v-if="item.message"> · {{ item.message }}</template>
                </span>
              </span>
            </button>
            <div class="mine-row__side">
              <BasePill :tone="requestPillTone(item.status)">{{ requestStatusLabel(item.status) }}</BasePill>
              <BaseButton v-if="item.resource" size="sm" variant="ghost" @click="openDetail(item.resource.id)">
                查看
              </BaseButton>
            </div>
          </li>
        </ul>
        <div v-if="myRequests.hasMore.value" class="load-more">
          <BaseButton variant="ghost" :loading="myRequests.loadingMore.value" @click="myRequests.loadMore()">
            加载更多
          </BaseButton>
        </div>
      </BaseCard>
    </template>

    <ResourceDetailModal
      :resource-id="focusId"
      :can-manage="can('resources.manage')"
      @close="closeDetail"
      @changed="refreshAll"
      @edit="openEdit"
    />

    <ResourceFormModal
      :open="formOpen"
      :resource-id="editing?.id ?? null"
      :prefill="editing"
      @close="formOpen = false"
      @saved="onSaved"
    />
  </div>
</template>

<style scoped>
.resources-page {
  min-width: 0;
}

.res-rule {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  margin-bottom: 16px;
  border-radius: 9px;
  background: var(--sand);
  color: var(--ink-3);
  font-size: 11.5px;
  line-height: 1.6;
}

.res-rule svg {
  flex: 0 0 auto;
  color: var(--accent);
}

.search {
  display: flex;
  align-items: center;
  gap: 8px;
}

.search__input {
  width: 220px;
  height: 34px;
  font-size: 13px;
}

.filter-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 16px;
}

.filter-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  overflow-x: auto;
  scrollbar-width: none;
  padding-bottom: 2px;
}

.filter-chips::-webkit-scrollbar {
  display: none;
}

.chip--filter {
  height: 30px;
  padding: 0 13px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.chip--filter:hover {
  border-color: var(--sand-3);
  color: var(--ink);
}

.chip--filter.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}

.res-grid {
  gap: 20px;
}

.skeleton-card {
  border: 1px solid var(--line-soft);
  border-radius: var(--r);
  overflow: hidden;
  background: var(--card);
}

.skeleton-card__body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
}

.load-more {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.mine-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.mine-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 13px 2px;
  border-bottom: 1px solid var(--line-soft);
}

.mine-row:last-child {
  border-bottom: 0;
}

.mine-row:hover {
  background: #FCF9F4;
}

.mine-row__main {
  display: flex;
  align-items: center;
  gap: 12px;
  flex: 1;
  min-width: 0;
  text-align: left;
}

.mine-row__thumb {
  width: 62px;
  height: 46px;
  border-radius: 9px;
  background: var(--sand);
  display: grid;
  place-items: center;
  overflow: hidden;
  color: var(--ink-3);
  flex: 0 0 auto;
}

.mine-row__thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.mine-row__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.mine-row__title {
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mine-row__meta {
  font-size: 11.5px;
  color: var(--ink-3);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mine-row__side {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 0 0 auto;
}

.mine-row__count {
  font-size: 11.5px;
  color: var(--ink-3);
  white-space: nowrap;
}

@media (max-width: 980px) {
  .res-grid {
    gap: 16px;
  }
}

@media (max-width: 700px) {
  .toolbar {
    align-items: flex-start;
  }

  .toolbar__right,
  .search {
    width: 100%;
  }

  .search__input {
    flex: 1;
    width: auto;
  }

  .filter-row {
    flex-direction: column;
    align-items: stretch;
    gap: 8px;
  }

  .mine-row {
    align-items: flex-start;
    flex-direction: column;
    gap: 9px;
  }

  .mine-row__side {
    width: 100%;
    justify-content: flex-start;
    flex-wrap: wrap;
  }

  .mine-row__main {
    width: 100%;
  }
}
</style>
