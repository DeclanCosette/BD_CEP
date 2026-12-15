<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { formatDate } from '@/lib/date';
import type { Card } from '../api';
import { themeImageUrl } from '../themeImage';

const props = defineProps<{
  card: Card;
}>();

const themeStyle = computed(() => ({
  '--tc': props.card.theme?.color || 'var(--sand)',
  '--td': props.card.theme?.deep || 'var(--ink)',
}));

const themeName = computed(() => props.card.theme?.name ?? '点赞卡');

const imageSrc = computed(() => themeImageUrl(props.card.theme));
const imageFailed = ref(false);
const showImage = computed(() => !!imageSrc.value && !imageFailed.value);

watch(
  () => [props.card.id, imageSrc.value],
  () => {
    imageFailed.value = false;
  },
);

const stamp = computed(() => {
  if (props.card.status === 'redeemed') return '已兑换';
  if (props.card.status === 'expired') return '已过期';
  return '';
});
</script>

<template>
  <article class="card-face" :style="themeStyle">
    <div class="card-face__art">
      <img
        v-if="showImage"
        class="card-face__img"
        :src="imageSrc ?? ''"
        :alt="`${themeName}卡`"
        loading="lazy"
        @error="imageFailed = true"
      />
      <span v-else class="card-face__fallback">{{ themeName }}</span>

      <span class="card-face__theme">{{ themeName }}</span>
      <span v-if="stamp" class="card-face__stamp" :class="`is-${card.status}`">{{ stamp }}</span>
    </div>

    <div class="card-face__meta">
      <div class="card-face__row">
        <b class="card-face__to">TO {{ card.to.name }}</b>
        <i class="card-face__date">{{ formatDate(card.createdAt, false) }}</i>
      </div>
      <p class="card-face__msg">{{ card.message }}</p>
      <p class="card-face__from">FROM {{ card.from.name }}</p>
    </div>
  </article>
</template>

<style scoped>
.card-face {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.card-face__art {
  position: relative;
  display: block;
  aspect-ratio: 2 / 3;
  border-radius: 12px;
  overflow: hidden;
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 58%),
    var(--tc, var(--sand));
  color: var(--td, var(--ink));
  box-shadow: 0 10px 24px -18px rgba(60, 40, 24, 0.7);
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.card-face__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.4s ease;
}

.card-face__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 20px;
  letter-spacing: 0.08em;
  color: var(--td, var(--ink));
}

.card-face__theme {
  position: absolute;
  top: 8px;
  left: 8px;
  max-width: 70%;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  color: #4a3b2c;
  font-size: 10.5px;
  font-style: normal;
  letter-spacing: 0.04em;
  line-height: 1.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-face__stamp {
  position: absolute;
  top: 12px;
  right: 10px;
  padding: 1px 6px;
  border: 1.5px solid rgba(255, 255, 255, 0.85);
  border-radius: 4px;
  color: var(--card);
  font-size: 10px;
  letter-spacing: 0.08em;
  transform: rotate(-8deg);
  background: var(--card-stamp-bg);
}

.card-face__stamp.is-expired {
  background: color-mix(in srgb, var(--line) 70%, transparent);
}

.card-face__meta {
  display: flex;
  flex-direction: column;
  gap: 5px;
  padding: 10px 2px 0;
}

.card-face__row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.card-face__to {
  min-width: 0;
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: var(--ink-2);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-face__date {
  flex: 0 0 auto;
  font-size: 10.5px;
  font-style: normal;
  color: var(--ink-3);
}

.card-face__msg {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--ink);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  word-break: break-word;
}

.card-face__from {
  margin: 0;
  font-size: 10.5px;
  letter-spacing: 0.05em;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

@media (max-width: 700px) {
  .card-face__msg {
    -webkit-line-clamp: 3;
  }
}
</style>
