<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { useSessionStore } from '@/stores/session';
import { formatDate } from '@/lib/date';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSelect from '@/components/base/BaseSelect.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import AlbumFormModal from '../components/AlbumFormModal.vue';
import UploadPanel from '../components/UploadPanel.vue';
import { createAlbum, fetchAlbums } from '../api';
import type { AlbumFilter, AlbumListItem, AlbumSort, AlbumVisibility } from '../types';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const toast = useToast();

const visibility = ref<AlbumFilter>(normalizeFilter(route.query.visibility));
const sort = ref<AlbumSort>(route.query.sort === 'oldest' ? 'oldest' : 'latest');

const items = ref<AlbumListItem[]>([]);
const nextCursor = ref<string | null>(null);
const total = ref(0);
const photoTotal = ref<number | null>(null);
const loading = ref(true);
const loadingMore = ref(false);
const error = ref<string | null>(null);
const creating = ref(false);
const formOpen = ref(false);
const uploadOpen = ref(false);
const uploadAlbumId = ref<string>('');

const canCreate = computed(() => can('albums.create'));
const canUpload = computed(() => can('albums.upload'));
const headerDesc = computed(() => {
  const n = total.value;
  const m = photoTotal.value;
  if (m === null) return `${n} 个相册。活动现场、日常瞬间，都在这里。`;
  return `${n} 个相册，${m} 张照片。活动现场、日常瞬间，都在这里。`;
});

const uploadableAlbums = computed(() => {
  const user = session.user;
  if (!user) return [];
  if (user.role === 'admin') return items.value;
  if (user.role === 'ceo' || user.role === 'reviewer') return items.value.filter((album) => album.owner.id === user.id);
  return [];
});
const uploadOptions = computed(() => uploadableAlbums.value.map((album) => ({ value: album.id, label: album.title })));
const uploadRemaining = computed(() => {
  const album = uploadableAlbums.value.find((item) => item.id === uploadAlbumId.value);
  return Math.max(0, 500 - (album?.photoCount ?? 0));
});

function normalizeFilter(value: unknown): AlbumFilter {
  return value === 'mine' || value === 'department' ? value : 'all';
}

function syncQuery() {
  void router.replace({
    query: {
      ...route.query,
      visibility: visibility.value === 'all' ? undefined : visibility.value,
      sort: sort.value === 'latest' ? undefined : sort.value,
    },
  });
}

function setFilter(value: AlbumFilter) {
  if (visibility.value === value) return;
  visibility.value = value;
  syncQuery();
  void load();
}

function setSort(value: AlbumSort) {
  if (sort.value === value) return;
  sort.value = value;
  syncQuery();
  void load();
}

async function load(more = false) {
  if (more) {
    if (!nextCursor.value || loadingMore.value) return;
    loadingMore.value = true;
  } else {
    loading.value = true;
    nextCursor.value = null;
    photoTotal.value = null;
  }
  error.value = null;
  try {
    const page = await fetchAlbums({
      visibility: visibility.value,
      sort: sort.value,
      cursor: more ? nextCursor.value ?? undefined : undefined,
    });
    items.value = more ? [...items.value, ...page.items] : page.items;
    nextCursor.value = page.nextCursor;
    if (typeof page.total === 'number') total.value = page.total;
    if (typeof page.photoTotal === 'number') photoTotal.value = page.photoTotal;
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '加载相册失败，请稍后重试';
  } finally {
    loading.value = false;
    loadingMore.value = false;
  }
}

function openCreate() {
  formOpen.value = true;
}

async function onCreate(payload: {
  title: string;
  description: string;
  date: string;
  visibility: AlbumVisibility;
  departmentIds: string[];
}) {
  creating.value = true;
  try {
    await createAlbum(payload);
    toast.success('相册已创建');
    formOpen.value = false;
    await load();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '创建相册失败');
  } finally {
    creating.value = false;
  }
}

function openUpload() {
  const target = uploadableAlbums.value[0];
  if (!target) {
    toast.warn(
      session.user?.role === 'ceo' || session.user?.role === 'reviewer'
        ? '请先创建自己的相册，再上传照片'
        : '暂无可上传照片的相册',
    );
    return;
  }
  uploadAlbumId.value = target.id;
  uploadOpen.value = true;
}

async function onUploaded() {
  toast.success('照片已加入相册');
  await load();
}

function onUploadSelect(value: string | number | null) {
  if (typeof value === 'string') uploadAlbumId.value = value;
}

onMounted(() => void load());

watch(
  () => route.query.visibility,
  (value) => {
    const next = normalizeFilter(value);
    if (next !== visibility.value) {
      visibility.value = next;
      void load();
    }
  },
);
</script>

<template>
  <div class="albums-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">光影 · ALBUMS</p>
        <h1 class="page-title">相册</h1>
        <p class="page-desc">{{ headerDesc }}</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canUpload" variant="ghost" @click="openUpload">
          <BaseIcon name="upload" :size="16" />
          上传照片
        </BaseButton>
        <BaseButton v-if="canCreate" variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          新建相册
        </BaseButton>
      </div>
    </header>

    <div class="toolbar">
      <div class="toolbar__left" role="group" aria-label="筛选相册">
        <button type="button" class="pill pill--clickable" :class="{ 'pill--active': visibility === 'all' }" @click="setFilter('all')">全部</button>
        <button type="button" class="pill pill--clickable" :class="{ 'pill--active': visibility === 'mine' }" @click="setFilter('mine')">我的</button>
        <button type="button" class="pill pill--clickable" :class="{ 'pill--active': visibility === 'department' }" @click="setFilter('department')">本部门</button>
      </div>
      <div class="toolbar__right">
        <div class="segmented" role="group" aria-label="排序">
          <button type="button" class="segmented__item" :class="{ 'is-active': sort === 'latest' }" @click="setSort('latest')">
            最新
          </button>
          <button type="button" class="segmented__item" :class="{ 'is-active': sort === 'oldest' }" @click="setSort('oldest')">
            最早
          </button>
        </div>
      </div>
    </div>

    <div v-if="error" class="albums-error" role="alert">
      <span>{{ error }}</span>
      <BaseButton size="sm" variant="ghost" @click="load()">重试</BaseButton>
    </div>

    <div v-if="loading" class="album-grid" aria-hidden="true">
      <div v-for="i in 6" :key="i" class="album-card album-card--skeleton">
        <span class="skeleton album-skeleton__cover" />
        <div class="album-card__body">
          <BaseSkeleton width="72%" height="15px" />
          <BaseSkeleton width="92%" height="12px" />
          <BaseSkeleton width="42%" height="11px" />
        </div>
      </div>
    </div>

    <template v-else-if="items.length === 0 && !error">
      <BaseEmpty
        title="还没有相册"
        desc="创建第一个相册，把现场留下来。"
        icon="album"
      >
        <BaseButton v-if="canCreate" variant="primary" style="margin-top: 8px" @click="openCreate">
          新建相册
        </BaseButton>
      </BaseEmpty>
    </template>

    <template v-else>
      <div class="album-grid">
        <router-link
          v-for="album in items"
          :key="album.id"
          class="album-card"
          :to="`/albums/${album.id}`"
          :aria-label="`打开相册：${album.title}`"
        >
          <div class="album-cover">
            <img v-if="album.coverUrl" :src="album.coverUrl" :alt="album.title" loading="lazy" />
            <span v-else class="album-cover__placeholder" aria-hidden="true">
              <BaseIcon name="image" :size="26" />
            </span>
            <span class="album-count">{{ album.photoCount }} 张</span>
          </div>
          <div class="album-card__body">
            <h2 class="album-card__title">{{ album.title }}</h2>
            <p v-if="album.description" class="album-card__desc clamp-2">{{ album.description }}</p>
            <div class="album-card__meta">
              <span>{{ formatDate(album.date) }}</span>
              <span class="album-card__vis">{{ album.visibility === 'all' ? '全员可见' : '指定部门可见' }}</span>
            </div>
          </div>
        </router-link>
      </div>

      <div v-if="nextCursor" class="albums-more">
        <BaseButton variant="ghost" :loading="loadingMore" @click="load(true)">加载更多</BaseButton>
      </div>
    </template>

    <AlbumFormModal
      v-model:open="formOpen"
      :loading="creating"
      :default-department-id="session.user?.deptId ?? null"
      :default-department-name="session.user?.deptName ?? null"
      @submit="onCreate"
    />

    <BaseModal v-model:open="uploadOpen" title="上传照片" labelled-by="album-upload-title">
      <div class="upload-modal">
        <BaseSelect
          :model-value="uploadAlbumId"
          label="目标相册"
          :options="uploadOptions"
          @update:model-value="onUploadSelect"
        />
        <UploadPanel
          v-if="uploadAlbumId"
          :album-id="uploadAlbumId"
          :remaining="uploadRemaining"
          @uploaded="onUploaded"
        />
      </div>
    </BaseModal>
  </div>
</template>

<style scoped>
.album-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.album-card {
  display: flex;
  flex-direction: column;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: 14px;
  overflow: hidden;
  box-shadow: var(--sh-1);
  transition: transform 0.22s ease, box-shadow 0.22s ease;
}

.album-card:hover {
  transform: translateY(-3px);
  box-shadow: var(--sh-2);
}

.album-cover {
  position: relative;
  aspect-ratio: 16 / 10;
  background: var(--sand);
  overflow: hidden;
}

.album-cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.album-cover__placeholder {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  color: var(--ink-3);
}

.album-count {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(40, 32, 26, 0.55);
  color: #fff;
  font-size: 12px;
  backdrop-filter: blur(4px);
}

.album-card__body {
  padding: 13px 16px 16px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.album-card__title {
  font-size: 14.5px;
  font-weight: 600;
  font-family: var(--font);
  line-height: 1.45;
  color: var(--ink);
}

.album-card__desc {
  font-size: 12px;
  color: var(--ink-2);
  line-height: 1.6;
}

.album-card__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-3);
}

.album-card__vis {
  color: var(--ink-3);
}

.album-card--skeleton {
  pointer-events: none;
}

.album-skeleton__cover {
  display: block;
  aspect-ratio: 16 / 10;
  border-radius: 0;
}

.albums-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 16px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #FBEAE4;
  color: var(--bad-text);
  font-size: 13px;
}

.albums-more {
  display: flex;
  justify-content: center;
  margin-top: 22px;
}

.upload-modal {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

@media (max-width: 700px) {
  .album-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }

  .toolbar {
    align-items: flex-start;
  }
}
</style>
