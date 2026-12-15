<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { formatDate } from '@/lib/date';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import AlbumFormModal from '../components/AlbumFormModal.vue';
import PhotoLightbox from '../components/PhotoLightbox.vue';
import UploadPanel from '../components/UploadPanel.vue';
import {
  deleteAlbum,
  deletePhoto,
  fetchAlbum,
  fetchPhotos,
  reorderPhotos,
  setCover,
  updateAlbum,
} from '../api';
import type { AlbumDetail, AlbumVisibility, PhotoItem } from '../types';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { can } = usePermission();

const albumId = computed(() => String(route.params.id ?? ''));
const album = ref<AlbumDetail | null>(null);
const photos = ref<PhotoItem[]>([]);
const nextCursor = ref<string | null>(null);
const photoTotal = ref(0);
const loading = ref(true);
const photoLoading = ref(false);
const photoLoadingMore = ref(false);
const photoError = ref<string | null>(null);
const loadError = ref<string | null>(null);
const notFound = ref(false);

const lightboxOpen = ref(false);
const lightboxIndex = ref(0);
const lightboxLoadingMore = ref(false);

const uploadOpen = ref(false);
const editOpen = ref(false);
const saving = ref(false);
const deletingAlbum = ref(false);
const confirmDeleteOpen = ref(false);

const reorderMode = ref(false);
const reorderSaving = ref(false);
const draggingIndex = ref<number | null>(null);
const dragOverIndex = ref<number | null>(null);

const canManage = computed(() => album.value?.canManage === true);
const canDelete = computed(() => album.value?.canDelete === true);
const canUpload = computed(() => can('albums.upload'));
const remaining = computed(() => Math.max(0, 500 - (album.value?.photoCount ?? 0)));
const descriptionExpanded = ref(false);

async function loadAlbum() {
  loading.value = true;
  loadError.value = null;
  notFound.value = false;
  try {
    album.value = await fetchAlbum(albumId.value);
    await loadPhotos(true);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound.value = true;
    else loadError.value = e instanceof ApiError ? e.message : '加载相册失败';
  } finally {
    loading.value = false;
  }
}

async function loadPhotos(reset = false) {
  if (reset) {
    photoLoading.value = true;
    photos.value = [];
    nextCursor.value = null;
    photoError.value = null;
  } else {
    if (!nextCursor.value || photoLoadingMore.value) return;
    photoLoadingMore.value = true;
  }
  try {
    const page = await fetchPhotos(albumId.value, { cursor: reset ? undefined : nextCursor.value ?? undefined });
    photos.value = reset ? page.items : [...photos.value, ...page.items];
    nextCursor.value = page.nextCursor;
    if (typeof page.total === 'number') photoTotal.value = page.total;
    else photoTotal.value = photos.value.length;
  } catch (e) {
    photoError.value = e instanceof ApiError ? e.message : '照片加载失败';
  } finally {
    photoLoading.value = false;
    photoLoadingMore.value = false;
  }
}

function openLightbox(index: number) {
  lightboxIndex.value = index;
  lightboxOpen.value = true;
}

async function lightboxLoadMore() {
  if (!nextCursor.value || lightboxLoadingMore.value) return;
  lightboxLoadingMore.value = true;
  try {
    const page = await fetchPhotos(albumId.value, { cursor: nextCursor.value });
    photos.value = [...photos.value, ...page.items];
    nextCursor.value = page.nextCursor;
    photoTotal.value = photos.value.length;
  } catch {
    toast.error('加载更多照片失败，请重试');
  } finally {
    lightboxLoadingMore.value = false;
  }
}

async function onUploaded(count: number) {
  toast.success(`已加入 ${count} 张照片`);
  uploadOpen.value = false;
  await Promise.all([loadAlbum(), loadPhotos(true)]);
}

async function onEdit(payload: {
  title: string;
  description: string;
  date: string;
  visibility: AlbumVisibility;
  departmentIds: string[];
}) {
  if (!album.value) return;
  saving.value = true;
  try {
    await updateAlbum(album.value.id, { ...payload, version: album.value.version });
    toast.success('相册信息已更新');
    editOpen.value = false;
    await loadAlbum();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '保存失败');
  } finally {
    saving.value = false;
  }
}

async function removePhoto(photo: PhotoItem) {
  if (!album.value) return;
  if (!window.confirm('删除这张照片？30 天内可恢复。')) return;
  try {
    await deletePhoto(album.value.id, photo.id, album.value.version);
    toast.success('照片已删除');
    await Promise.all([loadAlbum(), loadPhotos(true)]);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除照片失败');
    if (e instanceof ApiError && e.status === 409) await loadAlbum();
  }
}

async function makeCover(photo: PhotoItem) {
  if (!album.value) return;
  try {
    await setCover(album.value.id, photo.id, album.value.version);
    toast.success('已设为封面');
    await loadAlbum();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '设置封面失败');
  }
}

async function startReorder() {
  // 排序必须提交完整集合：先把剩余分页拉齐再进入拖动模式。
  let guard = 0;
  while (nextCursor.value && guard < 20) {
    await loadPhotos();
    guard += 1;
  }
  reorderMode.value = true;
}

function cancelReorder() {
  reorderMode.value = false;
  draggingIndex.value = null;
  dragOverIndex.value = null;
  void loadPhotos(true);
}

function movePhoto(from: number, to: number) {
  if (to < 0 || to >= photos.value.length) return;
  const list = [...photos.value];
  const [item] = list.splice(from, 1);
  list.splice(to, 0, item);
  photos.value = list;
}

function onDragStart(index: number) {
  draggingIndex.value = index;
}

function onDragOver(index: number) {
  dragOverIndex.value = index;
}

function onDrop(index: number) {
  const from = draggingIndex.value;
  draggingIndex.value = null;
  dragOverIndex.value = null;
  if (from === null || from === index) return;
  movePhoto(from, index);
}

async function saveReorder() {
  if (!album.value) return;
  reorderSaving.value = true;
  try {
    const res = await reorderPhotos(
      album.value.id,
      photos.value.map((photo) => photo.id),
      album.value.version,
    );
    toast.success('排序已保存');
    reorderMode.value = false;
    album.value = { ...album.value, version: res.version, photoCount: res.photoCount };
    await loadAlbum();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '保存排序失败');
    if (e instanceof ApiError && e.status === 409) await loadAlbum();
  } finally {
    reorderSaving.value = false;
  }
}

async function confirmDeleteAlbum() {
  if (!album.value) return;
  deletingAlbum.value = true;
  try {
    await deleteAlbum(album.value.id, album.value.version);
    toast.success('相册已删除，30 天内可在后台恢复');
    await router.push('/albums');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除相册失败');
  } finally {
    deletingAlbum.value = false;
    confirmDeleteOpen.value = false;
  }
}

function back() {
  void router.push({ path: '/albums', query: { visibility: route.query.visibility, sort: route.query.sort } });
}

onMounted(() => void loadAlbum());

watch(albumId, () => void loadAlbum());
</script>

<template>
  <div class="album-detail">
    <button type="button" class="album-back" @click="back">
      <BaseIcon name="arrowLeft" :size="15" />
      相册
    </button>

    <div v-if="notFound" class="card card--pad">
      <BaseEmpty title="相册不存在或已删除" desc="它可能已被删除，或者你没有查看权限。" icon="lock">
        <BaseButton variant="ghost" style="margin-top: 8px" @click="back">返回相册列表</BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="loading" class="stack">
      <BaseSkeleton width="42%" height="28px" />
      <BaseSkeleton width="64%" height="14px" />
      <div class="photo-grid">
        <span v-for="i in 9" :key="i" class="skeleton photo-skeleton" />
      </div>
    </div>

    <div v-else-if="loadError" class="card card--pad">
      <BaseEmpty title="相册加载失败" :desc="loadError" icon="info">
        <BaseButton variant="ghost" style="margin-top: 8px" @click="loadAlbum">重试</BaseButton>
      </BaseEmpty>
    </div>

    <template v-else-if="album">
      <header class="page-head album-head">
        <div class="page-head__text">
          <p class="eyebrow">光影 · {{ formatDate(album.date) }}</p>
          <h1 class="page-title">{{ album.title }}</h1>
          <div class="album-meta">
            <span>{{ album.photoCount }} 张照片</span>
            <span class="dot" aria-hidden="true" />
            <span>{{ album.visibility === 'all' ? '全员可见' : '指定部门可见' }}</span>
            <span class="dot" aria-hidden="true" />
            <span>由 {{ album.owner.name }} 创建</span>
          </div>
          <p v-if="album.description" class="album-desc" :class="{ 'is-expanded': descriptionExpanded }">
            {{ album.description }}
          </p>
          <button
            v-if="album.description && album.description.length > 80"
            type="button"
            class="album-desc__toggle"
            @click="descriptionExpanded = !descriptionExpanded"
          >
            {{ descriptionExpanded ? '收起' : '展开' }}
          </button>
        </div>
        <div class="page-head__actions">
          <BaseButton v-if="canManage && canUpload && !reorderMode" variant="ghost" @click="uploadOpen = true">
            <BaseIcon name="upload" :size="16" />
            补充照片
          </BaseButton>
          <BaseButton v-if="canManage && !reorderMode" variant="ghost" @click="editOpen = true">
            <BaseIcon name="edit" :size="16" />
            编辑相册
          </BaseButton>
          <BaseButton v-if="canDelete" variant="danger" @click="confirmDeleteOpen = true">
            <BaseIcon name="trash" :size="16" />
            删除相册
          </BaseButton>
        </div>
      </header>

      <div class="album-toolbar">
        <span class="album-toolbar__hint">
          {{ reorderMode ? '拖动照片调整顺序，保存后立即生效。' : `共 ${photoTotal} 张照片` }}
        </span>
        <div v-if="canManage && photos.length > 1" class="album-toolbar__actions">
          <template v-if="!reorderMode">
            <BaseButton size="sm" variant="ghost" @click="startReorder">调整排序</BaseButton>
          </template>
          <template v-else>
            <BaseButton size="sm" variant="ghost" @click="cancelReorder">取消</BaseButton>
            <BaseButton size="sm" variant="primary" :loading="reorderSaving" @click="saveReorder">保存排序</BaseButton>
          </template>
        </div>
      </div>

      <div v-if="photoError" class="albums-error" role="alert">
        <span>{{ photoError }}</span>
        <BaseButton size="sm" variant="ghost" @click="loadPhotos(true)">重试</BaseButton>
      </div>

      <div v-if="photoLoading" class="photo-grid" aria-hidden="true">
        <span v-for="i in 9" :key="i" class="skeleton photo-skeleton" />
      </div>

      <BaseEmpty
        v-else-if="photos.length === 0"
        title="相册还没有照片"
        desc="上传第一张照片吧。"
        icon="image"
      >
        <BaseButton v-if="canManage && canUpload" variant="primary" style="margin-top: 8px" @click="uploadOpen = true">
          上传照片
        </BaseButton>
      </BaseEmpty>

      <template v-else>
        <div class="photo-grid" :class="{ 'is-reordering': reorderMode }">
          <div
            v-for="(photo, index) in photos"
            :key="photo.id"
            class="photo"
            :class="{ 'is-dragging': draggingIndex === index, 'is-over': dragOverIndex === index }"
            :draggable="reorderMode"
            @dragstart="onDragStart(index)"
            @dragover.prevent="onDragOver(index)"
            @drop.prevent="onDrop(index)"
            @dragend="draggingIndex = null"
          >
            <button
              v-if="!reorderMode"
              type="button"
              class="photo__open"
              :aria-label="photo.caption || `查看第 ${index + 1} 张照片`"
              @click="openLightbox(index)"
            >
              <img :src="photo.urls.card" :alt="photo.caption || `第 ${index + 1} 张照片`" loading="lazy" />
              <span v-if="photo.caption" class="photo-cap">{{ photo.caption }}</span>
            </button>
            <div v-else class="photo__reorder">
              <img :src="photo.urls.thumb" :alt="photo.caption || `第 ${index + 1} 张照片`" loading="lazy" />
              <div class="photo__reorder-bar">
                <button type="button" class="photo__icon" aria-label="前移" @click="movePhoto(index, index - 1)">
                  <BaseIcon name="chevronLeft" :size="15" />
                </button>
                <span class="photo__order">{{ index + 1 }}</span>
                <button type="button" class="photo__icon" aria-label="后移" @click="movePhoto(index, index + 1)">
                  <BaseIcon name="chevronRight" :size="15" />
                </button>
              </div>
            </div>

            <div v-if="canManage && !reorderMode" class="photo__actions">
              <button type="button" class="photo__chip" @click.stop="makeCover(photo)">设为封面</button>
              <button type="button" class="photo__chip photo__chip--danger" @click.stop="removePhoto(photo)">删除</button>
            </div>
          </div>
        </div>

        <div v-if="nextCursor && !reorderMode" class="albums-more">
          <BaseButton variant="ghost" :loading="photoLoadingMore" @click="loadPhotos()">加载更多照片</BaseButton>
        </div>
      </template>
    </template>

    <PhotoLightbox
      v-if="lightboxOpen && photos.length"
      :items="photos"
      :index="lightboxIndex"
      :album-title="album?.title"
      :has-more="!!nextCursor"
      :loading-more="lightboxLoadingMore"
      @update:index="lightboxIndex = $event"
      @load-more="lightboxLoadMore"
      @close="lightboxOpen = false"
    />

    <BaseModal v-if="album && canManage && canUpload" v-model:open="uploadOpen" title="补充照片" labelled-by="album-detail-upload">
      <UploadPanel :album-id="album.id" :remaining="remaining" @uploaded="onUploaded" />
    </BaseModal>

    <AlbumFormModal
      v-if="album"
      v-model:open="editOpen"
      :album="album"
      :loading="saving"
      @submit="onEdit"
    />

    <BaseModal v-model:open="confirmDeleteOpen" title="删除相册" size="sm" labelled-by="album-delete-title">
      <p class="album-confirm">删除相册后，30 天内可在后台恢复。确定删除？</p>
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton variant="danger" :loading="deletingAlbum" @click="confirmDeleteAlbum">确定删除</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.album-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 14px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.album-back:hover {
  color: var(--accent-d);
}

.album-head {
  margin-bottom: 14px;
}

.album-meta {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  margin-top: 9px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.album-meta .dot {
  width: 3px;
  height: 3px;
  background: var(--sand-3);
}

.album-desc {
  margin-top: 10px;
  font-size: 13px;
  color: var(--ink-2);
  max-width: 720px;
  line-height: 1.7;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.album-desc.is-expanded {
  -webkit-line-clamp: unset;
  display: block;
}

.album-desc__toggle {
  margin-top: 4px;
  font-size: 12px;
  color: var(--accent-d);
}

.album-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  margin: 6px 0 14px;
}

.album-toolbar__hint {
  font-size: 12.5px;
  color: var(--ink-3);
}

.album-toolbar__actions {
  display: flex;
  gap: 8px;
}

.photo-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}

.photo-skeleton {
  display: block;
  aspect-ratio: 1;
  border-radius: 12px;
}

.photo {
  position: relative;
  aspect-ratio: 1;
  border-radius: 12px;
  overflow: hidden;
  background: var(--sand);
  transition: transform 0.4s ease, box-shadow 0.2s ease;
}

.photo:hover {
  transform: scale(1.04);
  z-index: 1;
}

.photo.is-reordering {
  cursor: grab;
}

.photo.is-dragging {
  opacity: 0.5;
}

.photo.is-over {
  box-shadow: 0 0 0 2px var(--accent);
}

.photo__open,
.photo__reorder {
  display: block;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: none;
  text-align: left;
}

.photo__open img,
.photo__reorder img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.photo-cap {
  position: absolute;
  inset: auto 0 0;
  padding: 18px 8px 7px;
  font-size: 12px;
  color: #fff;
  background: linear-gradient(rgba(24, 19, 16, 0), rgba(24, 19, 16, 0.72));
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.photo__reorder-bar {
  position: absolute;
  inset: auto 0 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  padding: 8px;
  background: rgba(24, 19, 16, 0.55);
  color: #fff;
}

.photo__order {
  font-size: 12px;
  min-width: 18px;
  text-align: center;
}

.photo__icon {
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border-radius: 8px;
  color: #fff;
  background: rgba(255, 255, 255, 0.14);
}

.photo__actions {
  position: absolute;
  top: 7px;
  right: 7px;
  display: flex;
  gap: 5px;
  opacity: 0;
  transition: opacity 0.16s ease;
}

.photo:hover .photo__actions,
.photo:focus-within .photo__actions {
  opacity: 1;
}

.photo__chip {
  height: 24px;
  padding: 0 8px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.88);
  color: var(--ink);
  font-size: 12px;
  backdrop-filter: blur(4px);
}

.photo__chip--danger {
  color: var(--bad-text);
}

.albums-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
  padding: 12px 14px;
  border-radius: 12px;
  background: #FBEAE4;
  color: var(--bad-text);
  font-size: 13px;
}

.albums-more {
  display: flex;
  justify-content: center;
  margin-top: 20px;
}

.album-confirm {
  font-size: 13.5px;
  color: var(--ink-2);
  line-height: 1.75;
}

@media (max-width: 700px) {
  .photo-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 6px;
  }

  .photo:hover {
    transform: none;
  }

  .photo__actions {
    opacity: 1;
  }
}

@media (prefers-reduced-motion: reduce) {
  .photo {
    transition: none;
  }

  .photo:hover {
    transform: none;
  }
}
</style>
