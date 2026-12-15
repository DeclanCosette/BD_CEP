<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { FestivalClaimStatus, FestivalInfo } from '../types';
import { countdownLabel, festivalDateParts, festivalMark } from '../date';

const props = withDefaults(
  defineProps<{
    festival: FestivalInfo | null;
    claim: FestivalClaimStatus;
    canClaim: boolean;
    claiming?: boolean;
    emptyHint?: string;
  }>(),
  { claiming: false, emptyHint: '当前没有进行中的节日活动' },
);

const emit = defineEmits<{ claim: [] }>();

const parts = computed(() => festivalDateParts(props.festival?.date));
const countdown = computed(() =>
  countdownLabel(props.festival?.daysLeft, props.festival?.status),
);
const mark = computed(() => festivalMark(props.festival?.icon, props.festival?.name));
const isActive = computed(() => props.festival?.status === 'active');
const claimable = computed(() => props.canClaim && isActive.value && !props.claim.claimed);
</script>

<template>
  <section v-if="festival" class="paper paper--festival fes-hero">
    <div class="fes-hero__main">
      <p class="fes-eyebrow">下一个节日</p>
      <h2 class="fes-title">{{ festival.name }}</h2>
      <p v-if="festival.description" class="fes-desc">{{ festival.description }}</p>

      <div class="fes-count">
        <span class="fes-count__num">{{ countdown }}</span>
      </div>
      <p class="fes-date">
        {{ parts.monthDay }}
        <span v-if="parts.weekday">· {{ parts.weekday }}</span>
      </p>

      <div v-if="festival.gift" class="fes-gift">
        <span class="fes-gift__label">节日福利</span>
        <span class="fes-gift__text">{{ festival.gift }}</span>
      </div>

      <div v-if="canClaim && (isActive || claim.claimed)" class="fes-actions">
        <BaseButton
          v-if="!claim.claimed"
          variant="primary"
          :loading="claiming"
          :disabled="!claimable"
          @click="emit('claim')"
        >
          {{ claimable ? '领取福利' : '暂不可领取' }}
        </BaseButton>
        <BaseButton v-else variant="ghost" disabled>已领取</BaseButton>
        <span v-if="claim.claimedAt" class="fes-claim-note">
          已于 {{ new Date(claim.claimedAt).toLocaleDateString('zh-CN') }} 领取
        </span>
      </div>
    </div>

    <div class="fes-hero__mark" aria-hidden="true">
      <span class="fes-mark">{{ mark }}</span>
      <span class="fes-mark__year">{{ parts.year }}</span>
      <BaseIcon name="festival" :size="18" class="fes-mark__icon" />
    </div>
  </section>

  <section v-else class="paper paper--festival fes-hero fes-hero--empty">
    <div class="empty">
      <span class="empty__icon"><BaseIcon name="festival" :size="20" /></span>
      <p class="empty__title">暂时没有进行中的节日</p>
      <p class="empty__desc">{{ emptyHint }}</p>
    </div>
  </section>
</template>

<style scoped>
.fes-hero {
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  overflow: hidden;
  margin-bottom: 26px;
}

.fes-hero--empty {
  display: block;
}

.fes-hero__main {
  padding: 34px 36px;
  min-width: 0;
}

.fes-eyebrow {
  font-size: 11px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: #9a7b60;
}

.fes-title {
  margin-top: 10px;
  font-family: var(--serif);
  font-size: 42px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--ink);
  line-height: 1.2;
}

.fes-desc {
  margin-top: 12px;
  max-width: 460px;
  font-size: 13.5px;
  line-height: 1.8;
  color: #6b5b4c;
}

.fes-count {
  margin-top: 18px;
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.fes-count__num {
  font-family: var(--serif);
  font-size: 46px;
  line-height: 1;
  color: var(--accent-d);
}

.fes-date {
  margin-top: 6px;
  font-size: 12px;
  color: #9a7b60;
}

.fes-gift {
  margin-top: 18px;
  display: inline-flex;
  flex-direction: column;
  gap: 3px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(196, 107, 69, 0.18);
  background: rgba(255, 255, 255, 0.6);
}

.fes-gift__label {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: #9a7b60;
}

.fes-gift__text {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
}

.fes-actions {
  margin-top: 18px;
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.fes-claim-note {
  font-size: 12px;
  color: #9a7b60;
}

.fes-hero__mark {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  border-left: 1px solid rgba(196, 107, 69, 0.14);
  background: rgba(255, 255, 255, 0.18);
}

.fes-mark {
  font-family: var(--serif);
  font-size: 100px;
  line-height: 1;
  color: var(--accent);
  opacity: 0.5;
}

.fes-mark__year {
  font-size: 11.5px;
  letter-spacing: 0.1em;
  color: #9a7b60;
}

.fes-mark__icon {
  color: #9a7b60;
  opacity: 0.7;
}

@media (max-width: 980px) {
  .fes-hero {
    grid-template-columns: 1fr;
  }

  .fes-hero__mark {
    flex-direction: row;
    height: 140px;
    border-left: 0;
    border-top: 1px solid rgba(196, 107, 69, 0.14);
  }

  .fes-mark {
    font-size: 80px;
  }
}

@media (max-width: 700px) {
  .fes-hero__main {
    padding: 24px 20px;
  }

  .fes-title {
    font-size: 32px;
  }

  .fes-count__num {
    font-size: 38px;
  }

  .fes-actions :deep(.btn) {
    min-height: 44px;
  }
}
</style>
