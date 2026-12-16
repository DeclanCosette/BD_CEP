<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { formatDate } from '@/lib/date';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import AlbumFormModal from '../components/AlbumFormModal.vue';
import { createAlbum, fetchAlbums } from '../api';
import type { AlbumListItem } from '../types';

const { can } = usePermission();
const toast = useToast();

const items = ref<AlbumListItem[]>([]);
const nextCursor = ref<string | null>(null);
const total = ref(0);
const photoTotal = ref<number | null>(null);
const loading = ref(true);
const loadingMore = ref(false);
const error = ref<string | null>(null);
const creating = ref(false);
const formOpen = ref(false);

const canCreate = computed(() => can('albums.create'));
const headerDesc = computed(() => {
  const n = total.value;
  const m = photoTotal.value;
  if (m === null) return `${n} 个相册。活动现场、日常瞬间，都在这里。`;
  return `${n} 个相册，${m} 张照片。活动现场、日常瞬间，都在这里。`;
});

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

onMounted(() => void load());
</script>

<template>
  <div class="albums-page">
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">相册</h1>
        <p class="page-desc">{{ headerDesc }}</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canCreate" variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          新建相册
        </BaseButton>
      </div>
    </header>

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
      @submit="onCreate"
    />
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

@media (max-width: 700px) {
  .album-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 14px;
  }
}
</style>
