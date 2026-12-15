<script setup lang="ts">
import { computed } from 'vue';
import { formatDate } from '@/lib/date';
import { tagLabel, type Card } from '../api';

const props = withDefaults(
  defineProps<{
    card: Card;
    revealCode?: boolean;
  }>(),
  { revealCode: false },
);

const themeStyle = computed(() => ({
  '--tc': props.card.theme?.color || 'var(--sand)',
  '--td': props.card.theme?.deep || 'var(--ink)',
}));

const themeName = computed(() => props.card.theme?.name ?? '点赞卡');

const slogan = computed(() => props.card.theme?.slogan ?? '');

const stamp = computed(() => {
  if (props.card.status === 'redeemed') return '已兑换';
  if (props.card.status === 'expired') return '已过期';
  return '';
});

const codeText = computed(() => {
  if (!props.card.code) return '';
  if (props.revealCode) return props.card.code;
  return props.card.code.replace(/[0-9A-Z]{2,}$/, (tail) => '*'.repeat(tail.length));
});
</script>

<template>
  <article class="card-face" :style="themeStyle">
    <div class="card-face__art">
      <span class="card-face__theme">{{ themeName }}</span>
      <span v-if="stamp" class="card-face__stamp" :class="`is-${card.status}`">{{ stamp }}</span>

      <div class="card-face__center">
        <p class="card-face__slogan">{{ slogan }}</p>
        <p class="card-face__message">{{ card.message }}</p>
      </div>

      <div class="card-face__foot">
        <span class="card-face__code" :title="revealCode ? '兑换码' : '兑换码已隐藏'">{{ codeText }}</span>
        <span v-if="card.tag" class="card-face__tag">{{ tagLabel(card.tag) }}</span>
      </div>
    </div>

    <div class="card-face__meta">
      <p class="card-face__to">TO · {{ card.to.name }}</p>
      <p class="card-face__date">{{ formatDate(card.createdAt) }}</p>
      <p class="card-face__from">FROM · {{ card.from.name }}</p>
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
  aspect-ratio: 2 / 3;
  display: flex;
  flex-direction: column;
  padding: 14px 13px 12px;
  border-radius: var(--r);
  background:
    linear-gradient(160deg, rgba(255, 255, 255, 0.34), rgba(255, 255, 255, 0) 58%),
    var(--tc, var(--sand));
  color: var(--td, var(--ink));
  box-shadow: 0 10px 24px -18px rgba(60, 40, 24, 0.7);
  overflow: hidden;
  transition: transform 0.4s ease, box-shadow 0.4s ease;
}

.card-face__theme {
  align-self: flex-start;
  max-width: 70%;
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.9);
  color: #4a3b2c;
  font-size: 10.5px;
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
  border: 1.5px solid rgba(255, 255, 255, 0.92);
  border-radius: 4px;
  color: #fff;
  font-size: 10px;
  letter-spacing: 0.08em;
  transform: rotate(-8deg);
  background: rgba(60, 40, 24, 0.35);
}

.card-face__stamp.is-expired {
  background: rgba(131, 119, 105, 0.55);
}

.card-face__center {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 8px;
  padding: 10px 0;
  min-height: 0;
}

.card-face__slogan {
  font-family: var(--serif);
  font-size: 12px;
  line-height: 1.6;
  opacity: 0.86;
}

.card-face__message {
  font-size: 12.5px;
  line-height: 1.6;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-face__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-face__code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 10.5px;
  letter-spacing: 0.1em;
  opacity: 0.82;
}

.card-face__tag {
  padding: 1px 7px;
  border: 1px solid currentColor;
  border-radius: 999px;
  font-size: 10px;
  line-height: 1.6;
  opacity: 0.85;
  white-space: nowrap;
}

.card-face__meta {
  padding: 9px 2px 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.card-face__to {
  font-size: 11.5px;
  font-weight: 600;
  letter-spacing: 0.05em;
  color: var(--ink-2);
}

.card-face__date {
  font-size: 10.5px;
  color: var(--ink-3);
}

.card-face__from {
  font-size: 10.5px;
  letter-spacing: 0.05em;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .card-face__message {
    -webkit-line-clamp: 4;
  }
}
</style>
