<script setup lang="ts">
import { computed } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { formatDuration, formatNumber } from '@/lib/format';
import { formatDate } from '@/lib/date';
import type { VideoSummary } from '../types';

const props = defineProps<{ video: VideoSummary; selected?: boolean }>();
const emit = defineEmits<{ select: [video: VideoSummary]; play: [video: VideoSummary] }>();

const badge = computed(() => {
  if (props.video.kind === 'live') return { text: '直播', tone: 'live' };
  if (props.video.kind === 'upcoming') return { text: '预告', tone: 'gold' };
  return { text: formatDuration(props.video.durationSeconds) || '回放', tone: 'dark' };
});

const statusText = computed(() => {
  if (props.video.kind === 'upcoming') {
    return props.video.startAt ? `${formatDate(props.video.startAt)} 开播` : '待定开播';
  }
  if (props.video.kind === 'live') {
    if (props.video.status === 'live') return '直播中';
    if (props.video.status === 'scheduled') {
      return props.video.startAt ? `${formatDate(props.video.startAt)} 开播` : '待定开播';
    }
    return '直播已结束';
  }
  if (props.video.playbackStatus === 'processing') return '转码中';
  if (props.video.playbackStatus === 'failed') return '暂不可播';
  return `${formatNumber(props.video.viewerCount)} 次播放`;
});
</script>

<template>
  <article
    class="video-card"
    :class="{ 'is-selected': selected }"
    role="button"
    tabindex="0"
    :aria-label="`查看视频：${video.title}`"
    @click="emit('select', video)"
    @keydown.enter="emit('select', video)"
  >
    <div class="video-card__cover">
      <img v-if="video.coverUrl" :src="video.coverUrl" :alt="video.title" loading="lazy" />
      <div v-else class="video-card__placeholder"><BaseIcon name="video" :size="30" /></div>
      <button
        v-if="video.playable"
        type="button"
        class="video-card__play"
        :aria-label="video.kind === 'live' ? `观看直播 ${video.title}` : `播放 ${video.title}`"
        @click.stop="emit('play', video)"
      >
        <BaseIcon name="play" :size="17" />
      </button>
      <span
        class="video-card__badge"
        :class="{
          'video-card__badge--gold': video.kind === 'upcoming',
          'video-card__badge--live': video.kind === 'live',
        }"
      >{{ badge.text }}</span>
    </div>

    <div class="video-card__body">
      <h3 class="video-card__title">{{ video.title }}</h3>
      <p class="video-card__desc">{{ video.description || '暂无简介' }}</p>
      <p class="video-card__meta">
        <span>{{ video.host.name }}</span>
        <span class="video-card__dot" aria-hidden="true">·</span>
        <span>{{ statusText }}</span>
        <span v-if="video.kind === 'upcoming' && video.reservationCount > 0" class="video-card__count">
          {{ formatNumber(video.reservationCount) }} 人已预约
        </span>
      </p>
    </div>
  </article>
</template>

<style scoped>
.video-card {
  background: var(--card);
  border: 1px solid var(--line-soft);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.video-card:hover,
.video-card:focus-visible {
  transform: translateY(-2px);
  box-shadow: var(--sh-2);
  border-color: var(--sand-2);
}

.video-card.is-selected {
  border-color: var(--accent);
  box-shadow: 0 0 0 2px var(--accent-soft);
}

.video-card__cover {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--sand-2);
  overflow: hidden;
}

.video-card__cover img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.video-card__placeholder {
  display: grid;
  place-items: center;
  height: 100%;
  color: var(--ink-3);
}

.video-card__play {
  position: absolute;
  inset: 0;
  margin: auto;
  width: 46px;
  height: 46px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(255, 255, 255, 0.9);
  color: var(--accent-d);
  transition: transform 0.16s ease;
}

.video-card__play:hover {
  transform: scale(1.08);
}

.video-card__badge {
  position: absolute;
  right: 10px;
  bottom: 10px;
  padding: 2px 7px;
  border-radius: 6px;
  font-size: 10.5px;
  color: #fff;
  background: rgba(35, 28, 22, 0.6);
  letter-spacing: 0.02em;
}

.video-card__badge--gold {
  background: var(--gold);
}

.video-card__badge--live {
  background: var(--live);
}

.video-card__body {
  padding: 13px 16px 16px;
}

.video-card__title {
  font-family: var(--font);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.video-card__desc {
  margin-top: 5px;
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-3);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  min-height: 38px;
}

.video-card__meta {
  margin-top: 9px;
  display: flex;
  align-items: center;
  gap: 5px;
  flex-wrap: wrap;
  font-size: 11.5px;
  color: var(--ink-3);
}

.video-card__count {
  margin-left: auto;
  color: var(--olive);
}
</style>
