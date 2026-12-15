<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { CarePackageItem, CarePackageState } from '../api';

const props = withDefaults(
  defineProps<{
    pkg: CarePackageItem;
    claiming?: boolean;
    canClaim?: boolean;
  }>(),
  { claiming: false, canClaim: true },
);

const emit = defineEmits<{ (e: 'claim', pkg: CarePackageItem): void }>();

const STATE_LABEL: Record<CarePackageState, string> = {
  available: '可领取',
  claimed: '已领取',
  expired: '已过期',
  locked: '未到时间',
  unavailable: '暂不可用',
};

const ICONS: Record<string, string> = {
  dinner: 'gift',
  taxi: 'send',
  night_snack: 'coffee',
};

const icon = computed(() => ICONS[props.pkg.type] ?? 'gift');
const stateLabel = computed(() => STATE_LABEL[props.pkg.state] ?? props.pkg.state);
const isAvailable = computed(() => props.pkg.state === 'available');
const buttonLabel = computed(() => {
  switch (props.pkg.state) {
    case 'available':
      return '领取';
    case 'claimed':
      return '已领取';
    case 'locked':
      return props.pkg.reasonText || '未到时间';
    case 'expired':
      return '已过期';
    default:
      return '暂不可用';
  }
});
const disabled = computed(() => !isAvailable.value || !props.canClaim);

function onClaim() {
  if (disabled.value || props.claiming) return;
  emit('claim', props.pkg);
}
</script>

<template>
  <article class="pkg-card" :class="`pkg-card--${pkg.state}`">
    <span v-if="pkg.state !== 'available'" class="pkg-card__ribbon">{{ stateLabel }}</span>

    <div class="pkg-card__top">
      <span class="pkg-card__icon"><BaseIcon :name="icon" :size="20" /></span>
      <span v-if="pkg.state === 'available'" class="pkg-card__pill">可领取</span>
    </div>

    <h3 class="pkg-card__name">{{ pkg.name }}</h3>
    <p class="pkg-card__value">{{ pkg.value }}</p>
    <p class="pkg-card__window">
      <BaseIcon name="clock" :size="13" />
      {{ pkg.timeWindow.start }}–{{ pkg.timeWindow.end }}
    </p>
    <p v-if="pkg.state === 'locked' && pkg.reasonText" class="pkg-card__hint">{{ pkg.reasonText }}</p>
    <p v-else-if="pkg.state === 'unavailable' && pkg.reasonText" class="pkg-card__hint">{{ pkg.reasonText }}</p>
    <p v-else-if="pkg.state === 'claimed' && pkg.claimedAt" class="pkg-card__hint">已于今日领取</p>

    <BaseButton
      class="pkg-card__btn"
      :variant="isAvailable ? 'primary' : 'soft'"
      size="sm"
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
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px;
  background: var(--sand);
  border: 1px solid var(--line);
  border-radius: var(--r);
  overflow: hidden;
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}

.pkg-card:hover {
  transform: translateY(-2px);
  box-shadow: var(--sh-1);
}

.pkg-card--claimed,
.pkg-card--expired,
.pkg-card--unavailable {
  opacity: 0.82;
}

.pkg-card--claimed:hover,
.pkg-card--expired:hover,
.pkg-card--unavailable:hover {
  transform: none;
  box-shadow: none;
}

.pkg-card__ribbon {
  position: absolute;
  top: 0;
  right: 0;
  padding: 3px 10px;
  font-size: 10.5px;
  letter-spacing: 0.04em;
  color: var(--ink-3);
  background: var(--card);
  border-bottom-left-radius: var(--r);
  border-left: 1px solid var(--line);
  border-bottom: 1px solid var(--line);
}

.pkg-card--expired .pkg-card__ribbon {
  color: var(--ink-3);
}

.pkg-card__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 30px;
}

.pkg-card__icon {
  display: grid;
  place-items: center;
  width: 36px;
  height: 36px;
  border-radius: 10px;
  color: var(--accent);
  background: var(--card);
}

.pkg-card__pill {
  font-size: 10.5px;
  padding: 2px 8px;
  border-radius: 999px;
  color: var(--card);
  background: var(--accent);
}

.pkg-card__name {
  margin-top: 6px;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
}

.pkg-card__value {
  font-size: 12px;
  color: var(--accent);
}

.pkg-card__window {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.pkg-card__hint {
  font-size: 11.5px;
  color: var(--ink-3);
}

.pkg-card__btn {
  margin-top: 8px;
}
</style>
