<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { BADGE_DESCRIPTIONS, BADGE_NAMES, formatDurationMs, optionLetter, type AttemptDetail } from '../api';

const props = withDefaults(
  defineProps<{
    detail: AttemptDetail;
    restarting?: boolean;
    pointsEarned?: number | null;
    canShare?: boolean;
  }>(),
  { restarting: false, pointsEarned: null, canShare: true },
);

const emit = defineEmits<{ restart: []; rank: [] }>();
const router = useRouter();

const answered = computed(() => props.detail.answers.filter((a) => a.prompt !== null));
const badgeDescription = computed(() => BADGE_DESCRIPTIONS[props.detail.badge]);

function share() {
  void router.push({
    name: 'forum-new',
    query: {
      board: 'share',
      title: `新人闯关拿了 ${props.detail.correctCount}/${props.detail.totalCount}，${props.detail.badgeName}`,
      tags: '新人,闯关',
      from: 'game',
      attempt: props.detail.id,
    },
  });
}
</script>

<template>
  <div class="game-done">
    <span class="game-badge" aria-hidden="true"><BaseIcon name="trophy" :size="30" /></span>
    <span class="game-eyebrow">通关</span>
    <h2 class="game-done__title">{{ BADGE_NAMES[detail.badge] }}</h2>
    <p class="game-done__desc">{{ badgeDescription }}</p>
    <div class="game-score" aria-live="polite">
      <b>{{ detail.correctCount }}</b>
      <span>/ {{ detail.totalCount }} 题答对 · 用时 {{ formatDurationMs(detail.durationMs) }}</span>
    </div>
    <p v-if="pointsEarned && pointsEarned > 0" class="game-points">
      <BaseIcon name="points" :size="14" /> 刷新最好成绩，获得 {{ pointsEarned }} 活跃积分
    </p>

    <div class="game-actions">
      <BaseButton variant="primary" :loading="restarting" @click="emit('restart')">再来一遍</BaseButton>
      <BaseButton v-if="canShare" variant="ghost" @click="share">
        <BaseIcon name="share" :size="15" /> 晒到论坛
      </BaseButton>
      <BaseButton variant="ghost" @click="emit('rank')">
        <BaseIcon name="trophy" :size="15" /> 看排行榜
      </BaseButton>
    </div>

    <section v-if="answered.length" class="game-review">
      <h3 class="game-review__title">逐题解析</h3>
      <article
        v-for="(answer, i) in answered"
        :key="answer.questionId"
        class="game-review__item"
        :class="answer.correct ? 'is-right' : 'is-wrong'"
      >
        <header class="game-review__head">
          <span class="game-review__index">第 {{ i + 1 }} 题</span>
          <span class="game-review__flag">
            <BaseIcon :name="answer.correct ? 'check' : 'close'" :size="13" />
            {{ answer.correct ? '答对' : '答错' }}
          </span>
        </header>
        <p class="game-review__prompt">{{ answer.prompt }}</p>
        <div class="game-review__opts">
          <div
            v-for="(option, oi) in answer.options"
            :key="oi"
            class="game-review__opt"
            :class="{
              'is-answer': oi === answer.correctIndex,
              'is-picked-wrong': oi === answer.selectedIndex && !answer.correct,
            }"
          >
            <i>{{ optionLetter(oi) }}</i>
            <span>{{ option }}</span>
          </div>
        </div>
        <p v-if="answer.explanation" class="game-review__tip">{{ answer.explanation }}</p>
      </article>
    </section>
  </div>
</template>

<style scoped>
.game-done {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.game-badge {
  width: 62px;
  height: 62px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  background: var(--accent-soft);
  color: var(--accent-d);
  margin-bottom: 14px;
}

.game-eyebrow {
  font-size: 11px;
  letter-spacing: 0.14em;
  color: var(--accent);
}

.game-done__title {
  margin-top: 4px;
  font-family: var(--serif);
  font-size: 26px;
}

.game-done__desc {
  margin-top: 6px;
  max-width: 420px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
}

.game-score {
  display: flex;
  align-items: baseline;
  justify-content: center;
  gap: 8px;
  margin: 18px 0 4px;
  flex-wrap: wrap;
}

.game-score b {
  font-family: var(--serif);
  font-size: 54px;
  line-height: 1;
  color: var(--accent-d);
}

.game-score span {
  font-size: 13px;
  color: var(--ink-3);
}

.game-points {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: var(--ok-text);
  margin-bottom: 4px;
}

.game-actions {
  display: flex;
  justify-content: center;
  gap: 10px;
  flex-wrap: wrap;
  margin: 16px 0 26px;
}

.game-review {
  width: 100%;
  text-align: left;
  border-top: 1px solid var(--line-soft);
  padding-top: 20px;
}

.game-review__title {
  font-size: 17px;
  margin-bottom: 14px;
}

.game-review__item {
  border: 1px solid var(--line-soft);
  border-radius: 12px;
  padding: 14px 16px;
  background: #fffdfa;
}

.game-review__item + .game-review__item {
  margin-top: 10px;
}

.game-review__item.is-right {
  border-color: #d9e3d0;
  background: #f6f9f1;
}

.game-review__item.is-wrong {
  border-color: #ecd3c7;
  background: #fdf3ef;
}

.game-review__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 6px;
}

.game-review__index {
  font-size: 11px;
  color: var(--ink-3);
  letter-spacing: 0.06em;
}

.game-review__flag {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--ink-2);
}

.is-right .game-review__flag {
  color: var(--ok-text);
}

.is-wrong .game-review__flag {
  color: #a05434;
}

.game-review__prompt {
  font-family: var(--serif);
  font-size: 15px;
  line-height: 1.6;
  margin-bottom: 10px;
}

.game-review__opts {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.game-review__opt {
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12.5px;
  color: var(--ink-2);
  padding: 6px 9px;
  border-radius: 8px;
  background: var(--card);
}

.game-review__opt i {
  width: 20px;
  height: 20px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  font-style: normal;
  font-size: 10.5px;
  background: var(--sand);
  color: var(--ink-2);
  flex: 0 0 auto;
}

.game-review__opt.is-answer {
  color: var(--ok-text);
  font-weight: 500;
}

.game-review__opt.is-answer i {
  background: var(--olive);
  color: #fff;
}

.game-review__opt.is-picked-wrong {
  color: var(--bad-text);
}

.game-review__opt.is-picked-wrong i {
  background: #c07050;
  color: #fff;
}

.game-review__tip {
  margin-top: 10px;
  padding: 10px 12px;
  border-radius: 10px;
  background: var(--sand);
  font-size: 12px;
  line-height: 1.75;
  color: var(--ink-2);
}

@media (max-width: 700px) {
  .game-done__title {
    font-size: 23px;
  }

  .game-score b {
    font-size: 46px;
  }

  .game-actions {
    flex-direction: column;
    width: 100%;
  }

  .game-actions :deep(.btn) {
    width: 100%;
    height: 44px;
  }
}
</style>
