<script setup lang="ts">
import { computed } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { FestivalClaimStatus, FestivalInfo } from '../types';
import { festivalDateParts, festivalMark } from '../date';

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
const mark = computed(() => festivalMark(props.festival?.icon, props.festival?.name));
const isActive = computed(() => props.festival?.status === 'active');
const claimable = computed(() => props.canClaim && isActive.value && !props.claim.claimed);
const showClaim = computed(() => props.canClaim && (isActive.value || props.claim.claimed));

/** 未来节日显示大数字；当天、已结束与无日期都走文案。 */
const countdownNumber = computed(() => {
  const daysLeft = props.festival?.daysLeft;
  if (props.festival?.status === 'ended' || daysLeft === null || daysLeft === undefined) return null;
  return daysLeft > 0 ? daysLeft : null;
});

const countdownText = computed(() => {
  if (props.festival?.status === 'ended') return '已结束';
  const daysLeft = props.festival?.daysLeft;
  if (daysLeft === null || daysLeft === undefined) return '—';
  if (daysLeft <= 0) return '就是今天';
  return '天后';
});
</script>

<template>
  <section v-if="festival" class="paper paper--festival fes-hero">
    <div class="fes-hero__main">
      <p class="fes-eyebrow">下一个节日</p>
      <h2 class="fes-title">{{ festival.name }}</h2>
      <p v-if="festival.description" class="fes-desc">{{ festival.description }}</p>

      <div class="fes-count">
        <template v-if="countdownNumber !== null">
          <span class="fes-count__num">{{ countdownNumber }}</span>
          <span class="fes-count__unit">{{ countdownText }}</span>
        </template>
        <span
          v-else
          class="fes-count__text"
          :class="{ 'fes-count__text--ended': festival.status === 'ended' }"
        >
          {{ countdownText }}
        </span>
        <span class="fes-count__date">
          {{ parts.monthDay }}<template v-if="parts.weekday"> · {{ parts.weekday }}</template>
        </span>
      </div>

      <div
        v-if="festival.gift || showClaim"
        class="fes-gift"
        :class="{ 'fes-gift--bare': !festival.gift }"
      >
        <div v-if="festival.gift" class="fes-gift__body">
          <span class="fes-gift__label">节日福利</span>
          <span class="fes-gift__text">{{ festival.gift }}</span>
        </div>
        <div v-if="showClaim" class="fes-actions">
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
        </div>
      </div>

      <p v-if="claim.claimed && claim.claimedAt" class="fes-claim-note">
        已于 {{ new Date(claim.claimedAt).toLocaleDateString('zh-CN') }} 领取
      </p>
    </div>

    <div class="fes-hero__mark" aria-hidden="true">
      <span class="fes-mark">{{ mark }}</span>
      <span class="fes-mark__year">{{ festival.name }} · {{ parts.year }}</span>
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
  position: relative;
  display: grid;
  grid-template-columns: 1.5fr 1fr;
  min-height: 340px;
  overflow: hidden;
  margin-bottom: 26px;
  border-radius: 22px;
}

.fes-hero--empty {
  display: block;
  min-height: 0;
}

.fes-hero__main {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 40px 42px;
  min-width: 0;
}

.fes-eyebrow {
  font-size: 12px;
  font-weight: 500;
  letter-spacing: 0.12em;
  color: #9a7b60;
}

.fes-title {
  margin-top: 10px;
  font-family: var(--serif);
  font-size: 46px;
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
  margin-top: 16px;
  display: flex;
  align-items: baseline;
  gap: 8px;
  flex-wrap: wrap;
}

.fes-count__num {
  font-family: var(--serif);
  font-size: 48px;
  line-height: 1;
  color: var(--accent-d);
}

.fes-count__unit {
  font-size: 13px;
  color: #6b5b4c;
}

.fes-count__text {
  font-family: var(--serif);
  font-size: 28px;
  line-height: 1.2;
  color: var(--accent-d);
}

.fes-count__text--ended {
  color: #9a7b60;
}

.fes-count__date {
  margin-left: 6px;
  font-size: 12.5px;
  color: #9a7b60;
}

.fes-gift {
  margin-top: 22px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 10px 12px 10px 16px;
  border-radius: 12px;
  border: 1px solid rgba(196, 107, 69, 0.16);
  background: #fbf5ef;
}

.fes-gift--bare {
  justify-content: flex-start;
  padding: 0;
  border: 0;
  background: none;
}

.fes-gift__body {
  display: flex;
  flex-direction: column;
  gap: 3px;
  min-width: 0;
}

.fes-gift__label {
  font-size: 10.5px;
  letter-spacing: 0.08em;
  color: #9a7b60;
}

.fes-gift__text {
  font-size: 13.5px;
  font-weight: 500;
  color: var(--ink);
}

.fes-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.fes-claim-note {
  margin-top: 10px;
  font-size: 11.5px;
  color: #9a7b60;
}

.fes-hero__mark {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--festival-paper-deep);
}

.fes-mark {
  font-family: var(--serif);
  font-size: 148px;
  line-height: 1;
  color: var(--accent);
  opacity: 0.55;
  transform: translateY(-16px);
}

.fes-mark__year {
  position: absolute;
  right: 32px;
  bottom: 28px;
  font-size: 11.5px;
  letter-spacing: 0.1em;
  color: #9a7b60;
}

@media (max-width: 1180px) {
  .fes-mark {
    font-size: 120px;
  }
}

@media (max-width: 980px) {
  .fes-hero {
    grid-template-columns: 1fr;
    min-height: 0;
  }

  .fes-hero__main {
    padding: 30px 28px 32px;
  }

  .fes-hero__mark {
    position: absolute;
    inset: 0;
    z-index: 0;
    align-items: flex-start;
    justify-content: flex-end;
    background: none;
    pointer-events: none;
  }

  .fes-mark {
    margin: 8px 16px 0 0;
    font-size: 120px;
    opacity: 0.12;
    transform: none;
  }

  .fes-mark__year {
    display: none;
  }
}

@media (max-width: 700px) {
  .fes-hero__main {
    padding: 24px 20px 26px;
  }

  .fes-title {
    font-size: 32px;
  }

  .fes-count {
    margin-top: 14px;
  }

  .fes-count__num {
    font-size: 38px;
  }

  .fes-count__text {
    font-size: 24px;
  }

  .fes-gift {
    flex-direction: column;
    align-items: stretch;
    gap: 12px;
    margin-top: 18px;
    padding: 12px 14px;
  }

  .fes-gift--bare {
    padding: 0;
  }

  .fes-actions {
    width: 100%;
  }

  .fes-actions :deep(.btn) {
    width: 100%;
    min-height: 44px;
  }

  .fes-mark {
    margin-right: 12px;
    font-size: 104px;
  }
}
</style>
