<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { formatDateTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import type { VideoDetail } from '../types';

const props = defineProps<{
  video: VideoDetail | null;
  busy?: boolean;
  manage?: boolean;
  canEndLive?: boolean;
}>();
const emit = defineEmits<{ reserve: []; cancel: []; edit: []; publish: []; archive: []; endLive: [] }>();

const now = ref(Date.now());
let timer: number | undefined;

function startTimer() {
  stopTimer();
  timer = window.setInterval(() => {
    now.value = Date.now();
  }, 1000);
}

function stopTimer() {
  if (timer !== undefined) {
    window.clearInterval(timer);
    timer = undefined;
  }
}

watch(
  () => props.video?.id,
  () => {
    now.value = Date.now();
    if (props.video && !props.video.reservationClosed) startTimer();
    else stopTimer();
  },
  { immediate: true },
);

onBeforeUnmount(stopTimer);

const countdown = computed(() => {
  const video = props.video;
  if (!video?.startAt) return '';
  const diff = new Date(video.startAt).getTime() - now.value;
  if (diff <= 0) return '即将开始';
  const total = Math.floor(diff / 1000);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => `${n}`.padStart(2, '0');
  if (days > 0) return `${days} 天 ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
});

const isUpcoming = computed(() => props.video?.kind === 'upcoming' || props.video?.kind === 'live');
const isLiveNow = computed(() => props.video?.kind === 'live' && props.video?.status === 'live');
const canReserve = computed(
  () => !!props.video && isUpcoming.value && !isLiveNow.value && !props.video.reservedByMe && !props.video.reservationClosed,
);
const canCancel = computed(
  () => !!props.video && isUpcoming.value && !isLiveNow.value && props.video.reservedByMe && !props.video.reservationClosed,
);
</script>

<template>
  <div v-if="video" class="video-info">
    <div class="video-info__head">
      <span class="chip" :class="video.kind === 'upcoming' ? 'chip--gold' : video.kind === 'live' ? 'chip--bad' : 'chip--accent'">
        {{ video.kind === 'upcoming' ? '预告' : video.kind === 'live' ? '直播' : '回放' }}
      </span>
      <span class="video-info__status">{{ isLiveNow ? '直播中' : video.status === 'draft' ? '草稿' : video.status === 'archived' ? '已归档' : '已发布' }}</span>
    </div>

    <h2 class="video-info__title">{{ video.title }}</h2>
    <p v-if="video.description" class="video-info__desc">{{ video.description }}</p>

    <div class="video-info__meta">
      <span>{{ video.host.name }}</span>
      <span v-if="video.durationSeconds">{{ Math.round(video.durationSeconds / 60) }} 分钟</span>
      <span>{{ formatNumber(video.viewerCount) }} 次播放</span>
      <span v-if="video.publishedAt">{{ formatDateTime(video.publishedAt) }} 发布</span>
      <span v-if="isUpcoming">{{ formatNumber(video.reservationCount) }} 人已预约</span>
    </div>

    <div v-if="isUpcoming && !isLiveNow" class="video-info__reserve">
      <div class="video-info__countdown">
        <BaseIcon name="clock" :size="15" />
        <span v-if="video.reservationClosed">预约已截止</span>
        <template v-else>
          <span class="video-info__countdown-label">{{ video.kind === 'live' ? '直播时间' : '开播倒计时' }}</span>
          <strong>{{ countdown }}</strong>
          <span class="muted">{{ video.startAt ? formatDateTime(video.startAt) : '时间待定' }}</span>
        </template>
      </div>
      <div class="video-info__actions">
        <BaseButton
          v-if="canReserve"
          variant="primary"
          :loading="busy"
          @click="emit('reserve')"
        >预约提醒</BaseButton>
        <template v-else-if="canCancel">
          <BaseButton variant="soft" :loading="busy" @click="emit('cancel')">取消预约</BaseButton>
          <span class="chip chip--olive">已预约 · 开播提醒</span>
        </template>
        <span v-else-if="video.reservedByMe" class="chip chip--olive">已预约</span>
      </div>
    </div>

    <div v-if="isLiveNow" class="video-info__live">
      <span class="chip chip--bad">LIVE</span>
      <span>直播进行中，点击左侧播放器观看</span>
    </div>

    <p v-if="isUpcoming && !isLiveNow && canReserve" class="video-info__hint">预约成功后，开播前 15 分钟会收到提醒。</p>

    <div v-if="manage || (canEndLive && isLiveNow)" class="video-info__manage">
      <BaseButton v-if="manage" size="sm" variant="ghost" @click="emit('edit')">
        <BaseIcon name="edit" :size="14" /> 编辑
      </BaseButton>
      <BaseButton v-if="manage && video.status === 'draft'" size="sm" variant="soft" @click="emit('publish')">发布</BaseButton>
      <BaseButton
        v-if="canEndLive && isLiveNow"
        size="sm"
        variant="danger"
        @click="emit('endLive')"
      >结束直播</BaseButton>
      <BaseButton
        v-if="manage && video.status !== 'draft' && video.status !== 'archived'"
        size="sm"
        variant="ghost"
        @click="emit('archive')"
      >归档</BaseButton>
    </div>
  </div>
</template>

<style scoped>
.video-info {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.video-info__head {
  display: flex;
  align-items: center;
  gap: 8px;
}

.video-info__status {
  font-size: 12px;
  color: var(--ink-3);
}

.video-info__title {
  font-size: clamp(20px, 2.6vw, 26px);
  line-height: 1.4;
}

.video-info__desc {
  font-size: 14px;
  line-height: 1.8;
  color: var(--ink-2);
  max-width: 760px;
}

.video-info__meta {
  display: flex;
  align-items: center;
  gap: 6px 14px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--ink-3);
}

.video-info__reserve {
  margin-top: 4px;
  padding: 13px 15px;
  border-radius: 12px;
  background: var(--sand);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.video-info__live {
  margin-top: 4px;
  padding: 11px 14px;
  border-radius: 12px;
  background: var(--bad-soft, #fbeae4);
  color: var(--bad-text, #a8391f);
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
}

.video-info__countdown {
  display: flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: var(--ink-2);
}

.video-info__countdown strong {
  font-family: var(--serif);
  font-size: 17px;
  color: var(--accent-d);
  letter-spacing: 0.04em;
}

.video-info__countdown-label {
  color: var(--ink-3);
}

.video-info__actions {
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
}

.video-info__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.video-info__manage {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}

@media (max-width: 700px) {
  .video-info__reserve {
    flex-direction: column;
    align-items: stretch;
  }

  .video-info__actions :deep(.btn) {
    width: 100%;
    height: 44px;
  }
}
</style>
