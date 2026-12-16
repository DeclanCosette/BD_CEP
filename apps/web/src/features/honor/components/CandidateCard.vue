<script setup lang="ts">
import { computed } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import type { HonorCandidate, HonorPeriodStatus } from '../api';

const props = withDefaults(
  defineProps<{
    candidate: HonorCandidate;
    votable?: boolean;
    isSelf?: boolean;
    voting?: boolean;
    highlight?: boolean;
    periodStatus?: HonorPeriodStatus;
    manageable?: boolean;
  }>(),
  {
    votable: false,
    isSelf: false,
    voting: false,
    highlight: false,
    periodStatus: 'open',
    manageable: false,
  },
);

const emit = defineEmits<{
  vote: [userId: string];
  unvote: [userId: string];
  remove: [userId: string];
}>();

const label = computed(() => {
  if (props.isSelf) return '不能给自己投票';
  if (props.candidate.votedByMe) return '已支持';
  if (!props.votable) {
    if (props.periodStatus === 'draft') return '尚未开始';
    return '投票已结束';
  }
  return '支持 TA';
});
</script>

<template>
  <article
    :id="`candidate-${candidate.userId}`"
    class="cand"
    :class="{ 'cand--highlight': highlight }"
  >
    <header class="cand__head">
      <BaseAvatar :name="candidate.name" :src="candidate.avatarUrl" size="md" :seed="candidate.userId" />
      <div class="cand__who">
        <p class="cand__name">{{ candidate.name }}</p>
        <p class="cand__dept">
          {{ candidate.dept || '—' }}
          <span v-if="candidate.title">· {{ candidate.title }}</span>
        </p>
      </div>
      <span v-if="candidate.votedByMe" class="cand__flag" aria-label="你已支持">已投</span>
    </header>

    <p class="cand__reason">{{ candidate.reason }}</p>

    <div class="cand__votes">
      <span class="cand__count">{{ candidate.voteCount }}</span>
      <span class="cand__unit">票</span>
      <span class="cand__pct">{{ candidate.votePercent }}%</span>
    </div>

    <BaseProgress
      :value="candidate.votePercent"
      :max="100"
      :label="`${candidate.name} 得票占比`"
    />

    <div class="cand__actions">
      <BaseButton
        v-if="candidate.votedByMe"
        variant="ghost"
        size="sm"
        block
        :loading="voting"
        @click="emit('vote', candidate.userId)"
      >
        已支持
      </BaseButton>
      <BaseButton
        v-else
        variant="primary"
        size="sm"
        block
        :loading="voting"
        :disabled="!votable || isSelf"
        @click="emit('vote', candidate.userId)"
      >
        {{ label }}
      </BaseButton>
      <button
        v-if="candidate.votedByMe && votable"
        type="button"
        class="cand__revoke"
        @click="emit('unvote', candidate.userId)"
      >
        撤票
      </button>
      <button
        v-if="manageable"
        type="button"
        class="cand__remove"
        @click="emit('remove', candidate.userId)"
      >
        移除
      </button>
    </div>
  </article>
</template>

<style scoped>
.cand {
  display: flex;
  flex-direction: column;
  gap: 10px;
  height: 100%;
  padding: 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
  transition: transform 0.16s ease, box-shadow 0.16s ease, border-color 0.16s ease;
}

.cand:hover {
  transform: translateY(-2px);
  border-color: var(--gold);
  box-shadow: var(--sh-2);
}

.cand--highlight {
  border-color: var(--gold);
}

.cand__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.cand__who {
  min-width: 0;
  flex: 1;
}

.cand__name {
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  line-height: 1.3;
}

.cand__dept {
  margin-top: 2px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.cand__flag {
  flex: 0 0 auto;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  color: var(--accent);
  background: var(--sand);
  border: 1px solid var(--line);
}

.cand__reason {
  flex: 1;
  font-size: 12.5px;
  line-height: 1.72;
  color: var(--ink-2);
}

.cand__votes {
  display: flex;
  align-items: baseline;
  gap: 4px;
}

.cand__count {
  font-family: var(--serif);
  font-size: 18px;
  font-weight: 600;
  color: var(--accent);
}

.cand__unit {
  font-size: 12px;
  color: var(--ink-3);
}

.cand__pct {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--ink-3);
}

.cand__actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.cand__revoke {
  flex: 0 0 auto;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 11.5px;
  color: var(--ink-3);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.cand__revoke:hover {
  color: var(--accent);
}

.cand__remove {
  flex: 0 0 auto;
  margin-left: auto;
  padding: 0;
  border: 0;
  background: transparent;
  font-size: 11.5px;
  color: var(--ink-3);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

.cand__remove:hover {
  color: var(--bad-text);
}

@media (max-width: 700px) {
  .cand {
    padding: 16px;
  }
}
</style>
