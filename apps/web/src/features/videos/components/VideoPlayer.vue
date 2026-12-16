<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import mpegts from 'mpegts.js';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { requestPlaybackTicket } from '../api';
import type { VideoSummary } from '../types';

const props = defineProps<{ video: VideoSummary | null }>();
const toast = useToast();

type FlvPlayer = ReturnType<typeof mpegts.createPlayer>;

const videoEl = ref<HTMLVideoElement | null>(null);
const playbackUrl = ref('');
const loading = ref(false);
const error = ref('');
const started = ref(false);
let flvPlayer: FlvPlayer | null = null;

const cover = computed(() => props.video?.coverUrl ?? null);
const isLive = computed(() => props.video?.kind === 'live');

function destroyFlv(target?: FlvPlayer) {
  if (!flvPlayer || (target && flvPlayer !== target)) return;
  try {
    flvPlayer.destroy();
  } catch {
    /* 忽略播放器销毁异常 */
  }
  flvPlayer = null;
}

function release() {
  destroyFlv();
  playbackUrl.value = '';
  started.value = false;
  error.value = '';
  if (videoEl.value) {
    videoEl.value.pause();
    videoEl.value.removeAttribute('src');
    videoEl.value.load();
  }
}

watch(
  () => [props.video?.id, props.video?.kind, props.video?.status].join('|'),
  () => {
    release();
    loading.value = false;
  },
);

function startFlv(url: string) {
  const el = videoEl.value;
  if (!el) throw new Error('播放器未就绪，请重试');
  if (!mpegts.getFeatureList().mseLivePlayback) {
    throw new Error('当前浏览器暂不支持直播播放，请使用 Chrome/Edge');
  }
  const player = mpegts.createPlayer(
    { type: 'flv', isLive: true, url },
    { enableStashBuffer: false, stashInitialSize: 128, lazyLoad: true },
  );
  player.on(mpegts.Events.ERROR, () => {
    destroyFlv(player);
    started.value = false;
    playbackUrl.value = '';
    error.value = '直播播放失败，请稍后重试';
    toast.error(error.value);
  });
  player.attachMediaElement(el);
  player.load();
  flvPlayer = player;
  void Promise.resolve(player.play()).catch(() => undefined);
}

async function play() {
  const video = props.video;
  if (!video?.playable) return;
  if (started.value && playbackUrl.value) {
    if (isLive.value) void Promise.resolve(flvPlayer?.play()).catch(() => undefined);
    else await videoEl.value?.play().catch(() => undefined);
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const ticket = await requestPlaybackTicket(video.id);
    playbackUrl.value = ticket.playbackUrl;
    started.value = true;
    await nextTick();
    if (isLive.value) startFlv(ticket.playbackUrl);
    else await videoEl.value?.play().catch(() => undefined);
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : e instanceof Error ? e.message : '视频加载失败，请稍后重试';
    started.value = false;
    playbackUrl.value = '';
    toast.error(error.value);
  } finally {
    loading.value = false;
  }
}
</script>

<template>
  <div class="player">
    <video
      v-if="started && playbackUrl"
      ref="videoEl"
      class="player__video"
      :src="isLive ? undefined : playbackUrl"
      controls
      playsinline
      preload="metadata"
    />
    <div v-else class="player__idle">
      <img v-if="cover" :src="cover" :alt="video?.title ?? '视频封面'" class="player__cover" />
      <div class="player__scrim" />
      <div class="player__center">
        <button
          v-if="video?.playable"
          type="button"
          class="player__play"
          :disabled="loading"
          :aria-label="loading ? '正在获取播放地址' : video.kind === 'live' ? `观看直播 ${video.title}` : `播放 ${video.title}`"
          @click="play"
        >
          <span v-if="loading" class="player__spin" aria-hidden="true" />
          <BaseIcon v-else name="play" :size="22" />
        </button>
        <p v-if="!video" class="player__hint">选择一段回放，把现场留下来。</p>
        <p v-else-if="video.kind === 'live' && video.status === 'scheduled'" class="player__hint">
          直播尚未开始，可先预约提醒
        </p>
        <p v-else-if="video.kind === 'live' && video.status === 'live' && !video.playable" class="player__hint">
          直播源暂不可用
        </p>
        <p v-else-if="video.kind === 'live'" class="player__hint">直播已结束</p>
        <p v-else-if="video.kind === 'upcoming'" class="player__hint">预告视频，开播后可在这里观看</p>
        <p v-else-if="!video.playable" class="player__hint">
          {{ video.playbackStatus === 'processing' ? '直播回放整理中，稍后可看' : '视频暂时无法播放' }}
        </p>
      </div>
      <p v-if="video" class="player__caption">{{ video.title }}</p>
    </div>
    <p v-if="error" class="player__error" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.player {
  position: relative;
  border-radius: 12px;
  overflow: hidden;
  background: #1e1915;
}

.player__video {
  width: 100%;
  aspect-ratio: 16 / 9;
  display: block;
  background: #1e1915;
}

.player__idle {
  position: relative;
  aspect-ratio: 16 / 9;
  display: grid;
  place-items: center;
  background: linear-gradient(150deg, #2a231d 0%, #1e1915 100%);
}

.player__cover {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  opacity: 0.55;
}

.player__scrim {
  position: absolute;
  inset: 0;
  background: radial-gradient(70% 70% at 50% 45%, rgba(30, 25, 21, 0.15), rgba(30, 25, 21, 0.7));
}

.player__center {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  padding: 20px;
  text-align: center;
}

.player__play {
  width: 58px;
  height: 58px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.92);
  color: var(--accent-d);
  transition: transform 0.16s ease;
}

.player__play:hover:not(:disabled) {
  transform: scale(1.06);
}

.player__play:disabled {
  cursor: wait;
  opacity: 0.85;
}

.player__spin {
  width: 20px;
  height: 20px;
  border: 2px solid var(--accent-d);
  border-right-color: transparent;
  border-radius: 50%;
  animation: player-spin 0.8s linear infinite;
}

@keyframes player-spin {
  to {
    transform: rotate(360deg);
  }
}

.player__hint {
  font-size: 13px;
  color: rgba(249, 244, 236, 0.82);
  letter-spacing: 0.02em;
}

.player__caption {
  position: absolute;
  z-index: 1;
  left: 16px;
  bottom: 12px;
  right: 16px;
  font-size: 12px;
  color: rgba(249, 244, 236, 0.7);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.player__error {
  padding: 8px 14px;
  font-size: 12.5px;
  color: #f3c9bd;
  background: rgba(168, 57, 31, 0.3);
}
</style>
