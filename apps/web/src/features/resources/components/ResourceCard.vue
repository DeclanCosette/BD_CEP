<script setup lang="ts">
import { computed } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BasePill from '@/components/base/BasePill.vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import { relativeTime } from '@/lib/date';
import { kindLabel, statusLabel, statusPillTone } from '../labels';
import type { ResourceItem } from '../api';

const props = defineProps<{ resource: ResourceItem }>();
const emit = defineEmits<{ open: [id: string] }>();

const tone = computed(() => statusPillTone(props.resource.status));
const isOffline = computed(() => props.resource.status === 'offline');

const cta = computed(() => {
  const item = props.resource;
  if (item.isMine) return { text: '我发布的', disabled: false };
  if (item.myRequestStatus === 'pending') return { text: '已申请', disabled: true };
  if (item.myRequestStatus === 'accepted') return { text: '已接受', disabled: true };
  if (item.status === 'available') return { text: '我想要', disabled: false };
  if (item.status === 'reserved') return { text: '已预定', disabled: true };
  if (item.status === 'completed') return { text: '已完成', disabled: true };
  return { text: '已下架', disabled: true };
});

function open() {
  emit('open', props.resource.id);
}
</script>

<template>
  <article
    class="res-card"
    :class="{ 'res-card--offline': isOffline }"
    tabindex="0"
    role="button"
    :aria-label="`查看资源：${resource.title}`"
    @click="open"
    @keydown.enter.prevent="open"
    @keydown.space.prevent="open"
  >
    <div class="res-art">
      <img
        v-if="resource.media"
        :src="resource.media.url"
        :alt="resource.media.alt || resource.title"
        loading="lazy"
      />
      <span v-else class="res-art__fallback"><BaseIcon name="image" :size="26" /></span>
      <span class="res-kind" :class="`res-kind--${resource.kind}`">{{ kindLabel(resource.kind) }}</span>
    </div>

    <div class="res-body">
      <div class="res-head">
        <h3 class="res-title clamp-2">{{ resource.title }}</h3>
        <BasePill :tone="tone">
          {{ statusLabel(resource.status) }}
        </BasePill>
      </div>

      <p class="res-desc clamp-2">{{ resource.description }}</p>
      <p v-if="resource.want" class="res-want">期望交换：{{ resource.want }}</p>

      <div class="res-meta">
        <BaseAvatar :name="resource.owner.displayName" :src="resource.owner.avatarUrl" size="xs" />
        <span class="res-meta__text">
          {{ resource.owner.displayName }}
          <template v-if="resource.owner.department"> · {{ resource.owner.department }}</template>
          · {{ relativeTime(resource.createdAt) }}
        </span>
      </div>

      <div class="res-foot">
        <span class="res-count">{{ resource.requestCount }} 人申请</span>
        <button
          type="button"
          class="btn btn--sm"
          :class="cta.disabled ? 'btn--ghost' : 'btn--primary'"
          :disabled="cta.disabled"
          @click.stop="open"
        >
          {{ cta.text }}
        </button>
      </div>
    </div>
  </article>
</template>

<style scoped>
.res-card {
  display: flex;
  flex-direction: column;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
  overflow: hidden;
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}

.res-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--sh-2);
  border-color: var(--sand-2);
}

.res-card:active {
  transform: translateY(1px);
}

.res-card--offline {
  opacity: 0.72;
}

.res-art {
  position: relative;
  aspect-ratio: 16 / 9;
  background: var(--sand);
}

.res-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.res-art__fallback {
  display: grid;
  place-items: center;
  width: 100%;
  height: 100%;
  color: var(--ink-3);
}

.res-kind {
  position: absolute;
  top: 10px;
  left: 10px;
  height: 21px;
  padding: 0 8px;
  display: inline-flex;
  align-items: center;
  border-radius: 999px;
  font-size: 10.5px;
  letter-spacing: 0.04em;
  background: var(--sand);
  color: var(--ink-2);
}

.res-kind--give {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.res-kind--borrow {
  background: #EAF0F4;
  color: #45606F;
}

.res-kind--swap {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.res-body {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 13px 15px 15px;
  flex: 1;
}

.res-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.res-title {
  font-family: var(--font);
  font-size: 14px;
  font-weight: 500;
  line-height: 1.45;
  color: var(--ink);
  min-width: 0;
}

.res-desc {
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-3);
}

.res-want {
  font-size: 11.5px;
  color: var(--accent-d);
  background: var(--accent-soft);
  border-radius: 7px;
  padding: 4px 8px;
}

.res-meta {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-top: auto;
  font-size: 11px;
  color: var(--ink-3);
}

.res-meta__text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.res-foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding-top: 9px;
  border-top: 1px solid var(--line-soft);
}

.res-count {
  font-size: 11px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .res-foot .btn {
    height: 36px;
    padding: 0 14px;
    font-size: 13px;
  }
}
</style>
