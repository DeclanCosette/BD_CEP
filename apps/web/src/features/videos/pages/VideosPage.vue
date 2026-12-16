<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { useInfiniteList } from '@/composables/useInfinite';
import VideoCard from '../components/VideoCard.vue';
import VideoEditorModal from '../components/VideoEditorModal.vue';
import VideoInfo from '../components/VideoInfo.vue';
import VideoPlayer from '../components/VideoPlayer.vue';
import {
  archiveVideo,
  cancelReserve,
  endLive,
  getVideo,
  listVideos,
  publishVideo,
  reserveVideo,
  type VideoFilter,
} from '../api';
import type { VideoDetail, VideoSummary } from '../types';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { can } = usePermission();
const canManage = computed(() => can('videos.manage'));
const canEndLive = computed(() => can('videos.live.end'));

const filters: Array<{ key: VideoFilter; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'live', label: '直播' },
  { key: 'replay', label: '回放' },
  { key: 'upcoming', label: '预告' },
];

const activeKind = ref<VideoFilter>('all');
const manageMode = ref(false);
const selected = ref<VideoDetail | null>(null);
const detailLoading = ref(false);
const detailError = ref('');
const actionBusy = ref(false);

const editorOpen = ref(false);
const editing = ref<VideoSummary | null>(null);

const archiveOpen = ref(false);
const archiveReason = ref('');
const archiveTarget = ref<VideoDetail | null>(null);

const endLiveOpen = ref(false);
const endLivePlaybackUrl = ref('');
const endLiveTarget = ref<VideoDetail | null>(null);

let livePollTimer: number | undefined;

const list = useInfiniteList<VideoSummary>(
  (cursor) =>
    listVideos({
      kind: activeKind.value === 'all' ? undefined : activeKind.value,
      cursor,
      limit: 20,
      scope: manageMode.value ? 'manage' : undefined,
    }),
  { immediate: false },
);

const items = computed(() => list.items.value);
const isEmpty = computed(() => !list.loading.value && !list.error.value && items.value.length === 0);

function selectFromRoute() {
  const id = typeof route.query.v === 'string' ? route.query.v : '';
  if (id) void selectVideo(id);
  else if (items.value.length) void selectVideo(items.value[0].id);
  else selected.value = null;
}

async function selectVideo(id: string) {
  if (route.query.v !== id) {
    void router.replace({ query: { ...route.query, v: id } });
  }
  detailLoading.value = true;
  detailError.value = '';
  try {
    selected.value = await getVideo(id);
  } catch (e) {
    detailError.value = e instanceof ApiError ? e.message : '视频信息加载失败';
    selected.value = null;
  } finally {
    detailLoading.value = false;
  }
}

function onCardSelect(video: VideoSummary) {
  void selectVideo(video.id);
}

function stopLivePolling() {
  if (livePollTimer !== undefined) {
    window.clearInterval(livePollTimer);
    livePollTimer = undefined;
  }
}

function startLivePolling() {
  stopLivePolling();
  const current = selected.value;
  if (!current || current.kind !== 'live' || current.status === 'archived') return;
  livePollTimer = window.setInterval(async () => {
    const id = selected.value?.id;
    if (!id) return;
    try {
      const fresh = await getVideo(id);
      if (selected.value?.id !== id) return;
      selected.value = fresh;
      const index = list.items.value.findIndex((item) => item.id === id);
      if (index >= 0) list.items.value[index] = fresh;
      if (fresh.kind !== 'live') {
        stopLivePolling();
        if (activeKind.value === 'live') {
          await list.reload();
          if (selected.value?.id === id && !list.items.value.some((item) => item.id === id)) {
            selected.value = null;
            if (items.value.length) void selectVideo(items.value[0].id);
          }
        }
      }
    } catch {
      /* 下一次轮询继续重试 */
    }
  }, 30_000);
}

watch(
  () => [selected.value?.id, selected.value?.kind, selected.value?.status].join('|'),
  () => startLivePolling(),
);

onBeforeUnmount(stopLivePolling);

function onCardPlay(video: VideoSummary) {
  void selectVideo(video.id);
}

function setKind(kind: VideoFilter) {
  if (activeKind.value === kind) return;
  activeKind.value = kind;
  selected.value = null;
  void router.replace({ query: { ...route.query, kind: kind === 'all' ? undefined : kind, v: undefined } });
  void reload();
}

async function reload() {
  await list.reload();
  if (items.value.length) void selectVideo(items.value[0].id);
  else selected.value = null;
}

async function reserve() {
  if (!selected.value) return;
  actionBusy.value = true;
  try {
    const result = await reserveVideo(selected.value.id);
    selected.value = {
      ...selected.value,
      reservedByMe: true,
      reservationCount: result.reservationCount,
    };
    toast.success('预约成功，开播前 15 分钟会收到提醒');
    await refreshCard(selected.value.id, { reservationCount: result.reservationCount });
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '预约失败，请重试');
  } finally {
    actionBusy.value = false;
  }
}

async function cancel() {
  if (!selected.value) return;
  actionBusy.value = true;
  try {
    await cancelReserve(selected.value.id);
    selected.value = {
      ...selected.value,
      reservedByMe: false,
      reservationCount: Math.max(0, selected.value.reservationCount - 1),
    };
    toast.success('已取消预约');
    await refreshCard(selected.value.id, {
      reservationCount: selected.value.reservationCount,
    });
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '取消预约失败，请重试');
  } finally {
    actionBusy.value = false;
  }
}

async function refreshCard(id: string, patch: Partial<VideoSummary>) {
  const index = list.items.value.findIndex((item) => item.id === id);
  if (index >= 0) {
    list.items.value[index] = { ...list.items.value[index], ...patch };
  }
}

function openEditor(video?: VideoSummary | null) {
  editing.value = video ?? null;
  editorOpen.value = true;
}

async function onSaved(id: string) {
  manageMode.value = true;
  await list.reload();
  await selectVideo(id);
}

async function publishSelected() {
  if (!selected.value) return;
  actionBusy.value = true;
  try {
    await publishVideo(selected.value.id);
    toast.success('视频已发布');
    await list.reload();
    await selectVideo(selected.value.id);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '发布失败，请重试');
  } finally {
    actionBusy.value = false;
  }
}

function openArchive() {
  archiveTarget.value = selected.value;
  archiveReason.value = '';
  archiveOpen.value = true;
}

async function confirmArchive() {
  const target = archiveTarget.value;
  if (!target) return;
  const reason = archiveReason.value.trim();
  if (reason.length < 2 || reason.length > 120) {
    toast.warn('请填写 2—120 字的归档理由');
    return;
  }
  actionBusy.value = true;
  try {
    await archiveVideo(target.id, reason);
    toast.success('视频已归档');
    archiveOpen.value = false;
    await list.reload();
    selected.value = null;
    if (items.value.length) void selectVideo(items.value[0].id);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '归档失败，请重试');
  } finally {
    actionBusy.value = false;
  }
}

function toggleManage() {
  manageMode.value = !manageMode.value;
  selected.value = null;
  void reload();
}

function openEndLive() {
  endLiveTarget.value = selected.value;
  endLivePlaybackUrl.value = '';
  endLiveOpen.value = true;
}

async function confirmEndLive() {
  const target = endLiveTarget.value;
  if (!target) return;
  actionBusy.value = true;
  try {
    const result = await endLive(target.id, endLivePlaybackUrl.value);
    toast.success(result.playable ? '直播已结束，回放已可观看' : '直播已结束，回放稍后整理');
    endLiveOpen.value = false;
    await list.reload();
    await selectVideo(target.id);
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '结束直播失败，请重试');
  } finally {
    actionBusy.value = false;
  }
}

onMounted(async () => {
  const kindParam = route.query.kind;
  if (kindParam === 'live' || kindParam === 'replay' || kindParam === 'upcoming') {
    activeKind.value = kindParam;
  }
  await list.reload();
  selectFromRoute();
});

watch(
  () => route.query.kind,
  (kind) => {
    const next = kind === 'live' || kind === 'replay' || kind === 'upcoming' ? kind : 'all';
    if (next !== activeKind.value) {
      activeKind.value = next;
      selected.value = null;
      void reload();
    }
  },
);
</script>

<template>
  <div class="videos-page">
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">视频与直播</h1>
        <p class="page-desc">分享会、培训、客户故事。直播结束后自动转为回放，错过也能补。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="ghost" @click="setKind('upcoming')">
          <BaseIcon name="calendar" :size="16" />
          查看预告
        </BaseButton>
        <BaseButton v-if="canManage" variant="soft" @click="openEditor(null)">
          <BaseIcon name="plus" :size="16" />
          新建视频
        </BaseButton>
      </div>
    </header>

    <!-- 顶部播放与信息 -->
    <section class="videos-hero" aria-label="当前视频">
      <div class="videos-hero__player">
        <VideoPlayer :video="selected" />
      </div>
      <div class="videos-hero__info">
        <div v-if="detailLoading" class="stack">
          <BaseSkeleton width="60%" height="22px" />
          <BaseSkeleton :count="3" height="13px" />
          <BaseSkeleton width="40%" height="13px" />
        </div>
        <div v-else-if="detailError" class="videos-hero__error">
          <p>{{ detailError }}</p>
          <BaseButton size="sm" variant="ghost" @click="selected && selectVideo(selected.id)">重试</BaseButton>
        </div>
        <VideoInfo
          v-else-if="selected"
          :video="selected"
          :busy="actionBusy"
          :manage="canManage"
          :can-end-live="canEndLive"
          @reserve="reserve"
          @cancel="cancel"
          @edit="openEditor(selected)"
          @publish="publishSelected"
          @archive="openArchive"
          @end-live="openEndLive"
        />
        <div v-else class="videos-hero__empty">
          <p class="serif">选一段回放，或看看下一场什么时候开始。</p>
        </div>
      </div>
    </section>

    <!-- 筛选 -->
    <div class="toolbar videos-toolbar">
      <div class="videos-chips" role="tablist" aria-label="视频分类">
        <button
          v-for="filter in filters"
          :key="filter.key"
          type="button"
          role="tab"
          class="videos-chip"
          :class="{ 'is-active': activeKind === filter.key }"
          :aria-selected="activeKind === filter.key"
          @click="setKind(filter.key)"
        >
          {{ filter.label }}
        </button>
      </div>
      <div class="toolbar__right">
        <BaseChip>{{ items.length }} 个视频</BaseChip>
        <BaseButton v-if="canManage" size="sm" variant="ghost" @click="toggleManage">
          {{ manageMode ? '返回浏览' : '管理视频' }}
        </BaseButton>
      </div>
    </div>

    <!-- 列表 -->
    <section class="section" aria-label="视频列表">
      <div v-if="list.loading.value" class="videos-grid" aria-busy="true">
        <div v-for="i in 4" :key="i" class="videos-skeleton card">
          <div class="videos-skeleton__cover" />
          <div class="videos-skeleton__body">
            <BaseSkeleton width="80%" height="14px" />
            <BaseSkeleton width="55%" height="12px" />
          </div>
        </div>
      </div>

      <div v-else-if="list.error.value" class="videos-error">
        <p>视频列表加载失败，请稍后重试。</p>
        <BaseButton variant="ghost" size="sm" @click="reload">重试</BaseButton>
      </div>

      <BaseEmpty
        v-else-if="isEmpty"
        :title="manageMode ? '还没有视频草稿' : '这个分类暂时没有内容'"
        :desc="manageMode ? '新建一个视频草稿，发布后会出现在这里。' : '换个分类看看，或稍后再来。'"
        icon="video"
      >
        <BaseButton v-if="!manageMode && activeKind !== 'all'" size="sm" variant="ghost" @click="setKind('all')">
          查看全部
        </BaseButton>
        <BaseButton v-else-if="manageMode && canManage" size="sm" variant="primary" @click="openEditor(null)">
          新建视频
        </BaseButton>
      </BaseEmpty>

      <template v-else>
        <div class="videos-grid">
          <VideoCard
            v-for="video in items"
            :key="video.id"
            :video="video"
            :selected="selected?.id === video.id"
            @select="onCardSelect"
            @play="onCardPlay"
          />
        </div>
        <div v-if="list.hasMore.value" class="videos-more">
          <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
            加载更多
          </BaseButton>
        </div>
      </template>
    </section>

    <VideoEditorModal
      v-model:open="editorOpen"
      :video="editing"
      :updated-at="selected?.updatedAt ?? null"
      @saved="onSaved"
    />

    <BaseModal v-model:open="endLiveOpen" title="结束直播" size="sm">
      <p class="archive-hint">结束后员工观看入口立即关闭，同一条记录转为回放。回放地址可留空，稍后编辑补充。</p>
      <BaseInput
        v-model="endLivePlaybackUrl"
        label="回放地址（可选）"
        placeholder="https://... 或对象存储 key"
        hint="填写后员工可立即观看回放；留空则显示「直播回放整理中」"
      />
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton variant="danger" :loading="actionBusy" @click="confirmEndLive">确认结束</BaseButton>
      </template>
    </BaseModal>

    <BaseModal v-model:open="archiveOpen" title="归档视频" size="sm">
      <p class="archive-hint">归档后，公开列表与详情将立即不可见；已预约的同事会收到预告取消提醒。</p>
      <BaseTextarea
        v-model="archiveReason"
        label="归档理由"
        placeholder="例如：内容过期"
        :rows="3"
        :maxlength="120"
        hint="仅记录在审计中，不会公开展示"
      />
      <template #footer="{ close }">
        <BaseButton variant="ghost" @click="close">取消</BaseButton>
        <BaseButton variant="danger" :loading="actionBusy" @click="confirmArchive">确认归档</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.videos-hero {
  display: grid;
  grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 26px;
  align-items: start;
  margin-bottom: 26px;
  padding: 18px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
  box-shadow: var(--sh-1);
}

.videos-hero__player {
  min-width: 0;
}

.videos-hero__info {
  min-width: 0;
}

.videos-hero__error {
  display: flex;
  flex-direction: column;
  gap: 10px;
  align-items: flex-start;
  padding: 18px 0;
  color: var(--ink-2);
  font-size: 13.5px;
}

.videos-hero__empty {
  display: grid;
  place-items: center;
  min-height: 220px;
  color: var(--ink-3);
  font-size: 14px;
  text-align: center;
}

.videos-toolbar {
  margin-bottom: 16px;
}

.videos-chips {
  display: flex;
  gap: 8px;
  overflow-x: auto;
  scrollbar-width: none;
}

.videos-chips::-webkit-scrollbar {
  display: none;
}

.videos-chip {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.videos-chip:hover {
  border-color: var(--sand-3);
  color: var(--ink);
}

.videos-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: #fff;
}

.videos-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.videos-skeleton {
  overflow: hidden;
}

.videos-skeleton__cover {
  aspect-ratio: 16 / 9;
  background: var(--sand-2);
  border-radius: 0;
}

.videos-skeleton__body {
  padding: 14px 16px 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.videos-error {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 48px 20px;
  text-align: center;
  color: var(--ink-3);
  font-size: 13.5px;
}

.videos-more {
  display: flex;
  justify-content: center;
  margin-top: 18px;
}

.archive-hint {
  margin-bottom: 14px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
}

@media (max-width: 980px) {
  .videos-hero {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .videos-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .videos-hero {
    padding: 12px;
    gap: 16px;
  }
}
</style>
