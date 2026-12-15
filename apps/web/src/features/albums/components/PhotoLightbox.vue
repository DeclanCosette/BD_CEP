<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { PhotoItem } from '../types';

const props = withDefaults(
  defineProps<{
    items: PhotoItem[];
    index: number;
    albumTitle?: string;
    hasMore?: boolean;
    loadingMore?: boolean;
  }>(),
  { albumTitle: '相册', hasMore: false, loadingMore: false },
);

const emit = defineEmits<{
  close: [];
  'update:index': [value: number];
  'load-more': [];
}>();

const failed = ref(false);
const touchStartX = ref<number | null>(null);
const rootRef = ref<HTMLElement | null>(null);
let previousOverflow = '';

const current = computed(() => props.items[props.index] ?? null);
const imageSrc = computed(() => current.value?.urls.full || current.value?.urls.card || current.value?.urls.thumb || '');
const imageFailed = computed(() => failed.value || !imageSrc.value);
const atStart = computed(() => props.index <= 0);
const atEnd = computed(() => props.index >= props.items.length - 1);
const canNext = computed(() => !atEnd.value || (props.hasMore && !props.loadingMore));

watch(
  () => current.value?.id,
  () => {
    failed.value = false;
  },
);

// 翻到当前集合末张时自动追加下一页；依赖不变不会重复触发，失败可由右箭头手动重试。
watch(
  () => [props.index, props.items.length, props.hasMore] as const,
  ([index, length, hasMore]) => {
    if (hasMore && !props.loadingMore && length > 0 && index >= length - 1) emit('load-more');
  },
  { immediate: true },
);

function close() {
  emit('close');
}

function go(delta: number) {
  if (delta < 0) {
    if (atStart.value) return;
    emit('update:index', props.index - 1);
    return;
  }
  if (atEnd.value) {
    if (props.hasMore && !props.loadingMore) emit('load-more');
    return;
  }
  emit('update:index', props.index + 1);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault();
    close();
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    go(-1);
  } else if (event.key === 'ArrowRight') {
    event.preventDefault();
    go(1);
  }
}

function onTouchStart(event: TouchEvent) {
  touchStartX.value = event.touches[0]?.clientX ?? null;
}

function onTouchEnd(event: TouchEvent) {
  const start = touchStartX.value;
  touchStartX.value = null;
  if (start === null) return;
  const end = event.changedTouches[0]?.clientX ?? start;
  const delta = end - start;
  if (Math.abs(delta) < 40) return;
  go(delta < 0 ? 1 : -1);
}

function alt(index: number): string {
  const photo = props.items[index];
  return photo?.caption || `${props.albumTitle} 第 ${index + 1} 张`;
}

onMounted(() => {
  previousOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  window.addEventListener('keydown', onKeydown);
  rootRef.value?.focus();
});

onBeforeUnmount(() => {
  document.body.style.overflow = previousOverflow;
  window.removeEventListener('keydown', onKeydown);
});
</script>

<template>
  <Teleport to="body">
    <div
      ref="rootRef"
      class="lb"
      role="dialog"
      aria-modal="true"
      :aria-label="albumTitle"
      tabindex="-1"
      @click.self="close"
      @touchstart.passive="onTouchStart"
      @touchend.passive="onTouchEnd"
    >
      <button class="lb__close" type="button" aria-label="关闭灯箱" @click="close">
        <BaseIcon name="close" :size="18" />
      </button>

      <button
        class="lb__arrow lb__arrow--prev"
        type="button"
        aria-label="上一张"
        :disabled="atStart"
        @click.stop="go(-1)"
      >
        <BaseIcon name="chevronLeft" :size="22" />
      </button>

      <figure v-if="current" class="lb__figure">
        <div v-if="imageFailed" class="lb__fallback">
          <BaseIcon name="image" :size="26" />
          <p>图片加载失败</p>
          <button class="btn btn--ghost btn--sm" type="button" @click.stop="failed = false">重试</button>
        </div>
        <img
          v-else
          class="lb__image"
          :src="imageSrc"
          :alt="alt(index)"
          @error="failed = true"
        />
        <figcaption class="lb__caption">
          <span class="lb__text">{{ current.caption || '　' }}</span>
          <span class="lb__count">{{ index + 1 }} / {{ items.length }}</span>
        </figcaption>
      </figure>

      <button
        class="lb__arrow lb__arrow--next"
        type="button"
        aria-label="下一张"
        :disabled="!canNext"
        @click.stop="go(1)"
      >
        <span v-if="loadingMore" class="lb__spin" aria-hidden="true" />
        <BaseIcon v-else name="chevronRight" :size="22" />
      </button>
    </div>
  </Teleport>
</template>

<style scoped>
.lb {
  position: fixed;
  inset: 0;
  z-index: 70;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 40px;
  background: rgba(24, 19, 16, 0.93);
  animation: lb-in 0.16s ease;
  outline: none;
}

.lb__figure {
  margin: 0;
  max-width: min(1000px, 92vw);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.lb__image {
  width: auto;
  max-width: min(1000px, 92vw);
  max-height: 74vh;
  border-radius: 10px;
  object-fit: contain;
  background: rgba(255, 255, 255, 0.04);
}

.lb__fallback {
  width: min(1000px, 92vw);
  height: 48vh;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.06);
  color: rgba(249, 244, 236, 0.72);
  font-size: 13px;
}

.lb__caption {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  color: rgba(249, 244, 236, 0.82);
  font-size: 12.5px;
}

.lb__text {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.lb__count {
  font-family: var(--font);
  font-size: 12px;
  color: rgba(249, 244, 236, 0.5);
  font-variant-numeric: tabular-nums;
  flex: 0 0 auto;
}

.lb__close,
.lb__arrow {
  position: absolute;
  display: grid;
  place-items: center;
  color: rgba(249, 244, 236, 0.82);
  background: rgba(255, 255, 255, 0.08);
  border-radius: 50%;
  transition: background 0.16s ease, opacity 0.16s ease;
}

.lb__close {
  width: 38px;
  height: 38px;
  top: 20px;
  right: 22px;
}

.lb__arrow {
  width: 44px;
  height: 44px;
  top: 50%;
  transform: translateY(-50%);
}

.lb__arrow--prev {
  left: 18px;
}

.lb__arrow--next {
  right: 18px;
}

.lb__close:hover,
.lb__arrow:hover:not(:disabled) {
  background: rgba(255, 255, 255, 0.16);
}

.lb__arrow:disabled {
  opacity: 0.28;
  cursor: default;
}

.lb__spin {
  width: 16px;
  height: 16px;
  border: 2px solid currentColor;
  border-right-color: transparent;
  border-radius: 50%;
  animation: lb-spin 0.7s linear infinite;
}

@keyframes lb-spin {
  to {
    transform: rotate(360deg);
  }
}

@keyframes lb-in {
  from {
    opacity: 0;
  }
}

@media (max-width: 700px) {
  .lb {
    padding: 16px;
  }

  .lb__arrow {
    display: none;
  }

  .lb__image {
    max-width: 100%;
    max-height: 74vh;
  }

  .lb__caption {
    flex-direction: column;
    align-items: flex-start;
    gap: 4px;
  }
}
</style>
