<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { tagLabel, type Card } from '../api';
import { themeImageUrl } from '../themeImage';

const props = withDefaults(
  defineProps<{
    card: Card;
    revealCode?: boolean;
    flipped?: boolean;
  }>(),
  { revealCode: false, flipped: false },
);

const emit = defineEmits<{ toggle: [] }>();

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

const statusText = computed(() => {
  if (props.card.status === 'redeemed') return '已兑换';
  if (props.card.status === 'expired') return '已过期';
  return '待兑换 · 凭码到前台';
});

const codeText = computed(() => {
  if (!props.card.code) return '—';
  if (props.revealCode) return props.card.code;
  return props.card.code.replace(/[0-9A-Z]{2,}$/, (tail) => '*'.repeat(tail.length));
});
</script>

<template>
  <div class="flip-wrap">
    <div
      class="flip"
      :class="{ 'is-flipped': flipped }"
      role="button"
      tabindex="0"
      :aria-pressed="flipped"
      :aria-label="flipped ? '翻回正面' : '翻到背面'"
      @click="emit('toggle')"
      @keydown.enter.prevent="emit('toggle')"
      @keydown.space.prevent="emit('toggle')"
    >
      <div class="flip-inner">
        <div class="flip-face flip-front" :style="themeStyle">
          <img
            v-if="showImage"
            :src="imageSrc ?? ''"
            :alt="`${themeName}卡`"
            @error="imageFailed = true"
          />
          <span v-else class="flip-front__fallback">{{ themeName }}</span>
          <span class="flip-front__theme">{{ themeName }}</span>
          <span v-if="stamp" class="flip-front__stamp" :class="`is-${card.status}`">{{ stamp }}</span>
        </div>

        <div class="flip-face flip-back" :style="themeStyle">
          <div class="cb-head">
            <b>使命</b>
            <span>心系大众，普及尖端科技</span>
            <b>价值观</b>
            <span>平等、勤俭、创新、善行</span>
          </div>
          <div class="cb-to">
            <span>TO：{{ card.to.name }}</span>
            <span>FROM：{{ card.from.name }}</span>
          </div>
          <p class="cb-msg">{{ card.message }}</p>
          <div class="cb-bottom">
            <span v-if="card.tag" class="cb-tag">{{ tagLabel(card.tag) }}</span>
            <div class="cb-code">
              <b>{{ codeText }}</b>
              <i>{{ statusText }}</i>
            </div>
          </div>
        </div>
      </div>
    </div>
    <p class="flip-hint">
      <BaseIcon name="refresh" :size="13" />
      点击卡片翻面
    </p>
  </div>
</template>

<style scoped>
.flip-wrap {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  width: 100%;
}

.flip {
  width: 100%;
  max-width: 268px;
  aspect-ratio: 2 / 3;
  perspective: 1400px;
  cursor: pointer;
  outline-offset: 4px;
}

.flip:focus-visible {
  outline: 2px solid var(--accent);
}

.flip-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.72s cubic-bezier(0.4, 0.1, 0.2, 1);
}

.flip.is-flipped .flip-inner {
  transform: rotateY(180deg);
}

.flip-face {
  position: absolute;
  inset: 0;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  border-radius: 14px;
  overflow: hidden;
  box-shadow: 0 16px 34px -22px rgba(60, 40, 24, 0.8);
}

.flip-front {
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 58%),
    var(--tc, var(--sand));
  color: var(--td, var(--ink));
}

.flip-front img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.flip-front__fallback {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--serif);
  font-size: 20px;
  letter-spacing: 0.08em;
}

.flip-front__theme {
  position: absolute;
  top: 8px;
  left: 8px;
  max-width: 70%;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  color: #4a3b2c;
  font-size: 10.5px;
  letter-spacing: 0.04em;
  line-height: 1.6;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.flip-front__stamp {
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

.flip-front__stamp.is-expired {
  background: color-mix(in srgb, var(--line) 70%, transparent);
}

.flip-back {
  transform: rotateY(180deg);
  background: var(--tc, var(--sand));
  color: var(--td, var(--ink));
  padding: 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.flip-back::before {
  content: '';
  position: absolute;
  inset: 0;
  background: rgba(255, 255, 255, 0.84);
  pointer-events: none;
}

.flip-back > * {
  position: relative;
  z-index: 1;
}

.cb-head {
  display: grid;
  grid-template-columns: auto 1fr;
  gap: 2px 8px;
  opacity: 0.82;
}

.cb-head b {
  font-size: 9.5px;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.cb-head span {
  font-size: 9.5px;
  line-height: 1.5;
}

.cb-to {
  display: flex;
  justify-content: space-between;
  gap: 8px;
  font-size: 10.5px;
  padding-bottom: 8px;
  border-bottom: 1px dashed currentColor;
  opacity: 0.9;
  letter-spacing: 0.02em;
}

.cb-msg {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  margin: 0;
  padding-top: 6px;
  font-family: var(--serif);
  font-size: 13px;
  line-height: 1.85;
  white-space: pre-wrap;
  word-break: break-word;
}

.cb-bottom {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 8px;
}

.cb-tag {
  font-size: 10px;
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid currentColor;
  opacity: 0.85;
  white-space: nowrap;
}

.cb-code {
  margin-left: auto;
  text-align: right;
  line-height: 1.4;
}

.cb-code b {
  display: block;
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 11.5px;
  letter-spacing: 0.1em;
}

.cb-code i {
  font-style: normal;
  font-size: 9px;
  opacity: 0.78;
}

.flip-hint {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0;
  font-size: 11.5px;
  color: var(--ink-3);
}
</style>
