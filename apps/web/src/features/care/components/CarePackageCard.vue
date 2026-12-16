<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import type { CarePackageItem } from '../api';

const props = withDefaults(
  defineProps<{
    pkg: CarePackageItem;
    claiming?: boolean;
    canClaim?: boolean;
  }>(),
  { claiming: false, canClaim: true },
);

const emit = defineEmits<{ (e: 'claim', pkg: CarePackageItem): void }>();

const ICONS: Record<string, string> = {
  dinner: '餐',
  taxi: '车',
  night_snack: '夜',
};

const iconText = computed(() => ICONS[props.pkg.type] ?? props.pkg.icon ?? '礼');
const isAvailable = computed(() => props.pkg.state === 'available');
const buttonLabel = computed(() => {
  switch (props.pkg.state) {
    case 'available':
      return '领取';
    case 'claimed':
      return '今日已领取';
    case 'locked':
      return props.pkg.reasonText || '未到时间';
    case 'expired':
      return '已过期';
    default:
      return props.pkg.reasonText || '暂无资格';
  }
});
const disabled = computed(() => !isAvailable.value || !props.canClaim);

function onClaim() {
  if (disabled.value || props.claiming) return;
  emit('claim', props.pkg);
}
</script>

<template>
  <article class="pkg-card">
    <span class="pkg-card__icon" aria-hidden="true">{{ iconText }}</span>
    <h3 class="pkg-card__name">{{ pkg.name }}</h3>
    <p class="pkg-card__meta">{{ pkg.value }} · {{ pkg.timeWindow.start }} 后</p>
    <p v-if="pkg.description" class="pkg-card__desc">{{ pkg.description }}</p>

    <BaseButton
      class="pkg-card__btn"
      :variant="isAvailable ? 'soft' : 'ghost'"
      block
      :loading="claiming"
      :disabled="disabled"
      @click="onClaim"
    >
      {{ buttonLabel }}
    </BaseButton>
  </article>
</template>

<style scoped>
.pkg-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  min-width: 0;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  box-shadow: var(--sh-1);
  text-align: center;
}

.pkg-card__icon {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  margin-bottom: 2px;
  border-radius: 50%;
  background: var(--sand);
  color: var(--accent-d);
  font-size: 14px;
}

.pkg-card__name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--ink);
}

.pkg-card__meta {
  font-size: 11px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.pkg-card__desc {
  font-size: 12px;
  line-height: 1.65;
  color: var(--ink-2);
}

.pkg-card__btn {
  margin-top: 8px;
}
</style>
