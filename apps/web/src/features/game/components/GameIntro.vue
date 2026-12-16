<script setup lang="ts">
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { GameBest } from '../api';

withDefaults(
  defineProps<{
    title: string;
    subtitle: string;
    questionCount: number;
    estimatedMinutes: number;
    best: GameBest | null;
    loading?: boolean;
    canPlay?: boolean;
  }>(),
  { loading: false, canPlay: true },
);

const emit = defineEmits<{ start: [] }>();
</script>

<template>
  <div class="game-intro">
    <span class="game-emoji" aria-hidden="true"><BaseIcon name="trophy" :size="30" /></span>
    <h2 class="game-intro__title">{{ title }}</h2>
    <p class="game-intro__desc">
      {{ subtitle }}。全部是入职第一周真会碰到的事，答错也会告诉你为什么。
    </p>
    <div class="game-rules">
      <span><BaseIcon name="clock" :size="14" /> 约 {{ estimatedMinutes }} 分钟</span>
      <span><BaseIcon name="grid" :size="14" /> {{ questionCount }} 关</span>
      <span>
        <BaseIcon name="trophy" :size="14" />
        最好成绩 {{ best ? `${best.correctCount}/${best.totalCount}` : `—/${questionCount}` }}
      </span>
    </div>
    <BaseButton
      v-if="canPlay"
      variant="primary"
      size="lg"
      :loading="loading"
      @click="emit('start')"
    >
      开始闯关
    </BaseButton>
    <p v-else class="game-intro__hint">当前账号没有答题权限，可查看规则与排行榜。</p>
    <p v-if="canPlay" class="game-intro__hint">每次挑战都会保留成绩；刷新最好成绩还能拿活跃积分。</p>
  </div>
</template>

<style scoped>
.game-intro {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
}

.game-emoji {
  width: 62px;
  height: 62px;
  border-radius: 18px;
  display: grid;
  place-items: center;
  background: var(--accent-soft);
  color: var(--accent-d);
  margin-bottom: 14px;
}

.game-intro__title {
  font-family: var(--serif);
  font-size: 26px;
}

.game-intro__desc {
  margin-top: 6px;
  max-width: 420px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
}

.game-rules {
  display: flex;
  justify-content: center;
  gap: 18px;
  flex-wrap: wrap;
  margin: 18px 0 22px;
}

.game-rules span {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 11.5px;
  color: var(--ink-3);
}

.game-intro__hint {
  margin-top: 16px;
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .game-intro__title {
    font-size: 23px;
  }

  .game-intro :deep(.btn) {
    width: 100%;
    height: 44px;
  }
}
</style>
