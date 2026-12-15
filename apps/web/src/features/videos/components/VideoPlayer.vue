<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import { requestPlaybackTicket } from '../api';
import type { VideoSummary } from '../types';

const props = defineProps<{ video: VideoSummary | null }>();
const toast = useToast();

const videoEl = ref<HTMLVideoElement | null>(null);
const playbackUrl = ref('');
const loading = ref(false);
const error = ref('');
const started = ref(false);

const cover = computed(() => props.video?.coverUrl ?? null);
const liveStarted = computed(() => {
  const video = props.video;
  if (!video || video.kind !== 'live') return false;
  if (video.status === 'live' || video.status === 'ended') return true;
  return !!video.startAt && new Date(video.startAt).getTime() <= Date.now();
});

function release() {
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
  () => props.video?.id,
  () => {
    release();
    loading.value = false;
  },
);

async function play() {
  if (!props.video?.playable) return;
  if (playbackUrl.value) {
    started.value = true;
    await videoEl.value?.play().catch(() => undefined);
    return;
  }
  loading.value = true;
  error.value = '';
  try {
    const ticket = await requestPlaybackTicket(props.video.id);
    playbackUrl.value = ticket.playbackUrl;
    started.value = true;
    await nextTick();
    await videoEl.value?.play().catch(() => undefined);
  } catch (e) {
    error.value = e instanceof ApiError ? e.message : '视频加载失败，请稍后重试';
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
      :src="playbackUrl"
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
          :aria-label="loading ? '正在获取播放地址' : `播放 ${video?.title ?? ''}`"
          @click="play"
        >
          <span v-if="loading" class="player__spin" aria-hidden="true" />
          <BaseIcon v-else name="play" :size="22" />
        </button>
        <p v-if="!video" class="player__hint">选择一段回放，把现场留下来。</p>
        <p v-else-if="video.kind === 'live' && !video.playable && liveStarted" class="player__hint">直播回放整理中</p>
        <p v-else-if="video.kind === 'upcoming'" class="player__hint">预告视频，开播后可在这里观看</p>
        <p v-else-if="video.kind !== 'live' && !video.playable" class="player__hint">
          {{ video.playbackStatus === 'processing' ? '视频正在转码，预计稍后可看' : '视频暂时无法播放' }}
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
