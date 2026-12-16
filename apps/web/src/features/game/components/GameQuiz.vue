<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import { optionLetter, type PublicQuestion } from '../api';

const props = withDefaults(
  defineProps<{
    questions: PublicQuestion[];
    submitting?: boolean;
  }>(),
  { submitting: false },
);

const answers = defineModel<Record<string, number>>('answers', { default: () => ({}) });

const emit = defineEmits<{ submit: [] }>();

const index = ref(0);
const current = computed<PublicQuestion | null>(() => props.questions[index.value] ?? null);
const selected = computed(() =>
  current.value ? answers.value[current.value.id] : undefined,
);
const total = computed(() => props.questions.length);
const answeredCount = computed(
  () => props.questions.filter((q) => answers.value[q.id] !== undefined).length,
);
const allAnswered = computed(
  () => props.questions.length > 0 && answeredCount.value === props.questions.length,
);
const isLast = computed(() => index.value >= total.value - 1);

watch(
  () => props.questions,
  () => {
    index.value = 0;
  },
);

function choose(optionIndex: number) {
  if (!current.value || props.submitting) return;
  answers.value = { ...answers.value, [current.value.id]: optionIndex };
}

function next() {
  if (!isLast.value) index.value = Math.min(total.value - 1, index.value + 1);
}

function prev() {
  if (index.value > 0) index.value -= 1;
}

function submit() {
  if (!allAnswered.value || props.submitting) return;
  emit('submit');
}

function onKeydown(event: KeyboardEvent) {
  if (props.submitting) return;
  const target = event.target as HTMLElement | null;
  if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
  const digit = Number(event.key);
  if (digit >= 1 && digit <= 4 && current.value && current.value.options.length >= digit) {
    event.preventDefault();
    choose(digit - 1);
    return;
  }
  if (event.key === 'Enter') {
    event.preventDefault();
    if (isLast.value) submit();
    else next();
  }
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div class="game-play">
    <div class="game-top">
      <div class="game-dots" aria-hidden="true">
        <i
          v-for="(question, i) in questions"
          :key="question.id"
          :class="{ done: answers[question.id] !== undefined && i !== index, on: i === index }"
        />
      </div>
      <span class="game-step">第 {{ index + 1 }} / {{ total }} 关</span>
    </div>

    <BaseProgress
      :value="index + 1"
      :max="total"
      :label="`第 ${index + 1} 关，共 ${total} 关`"
      class="game-progress"
    />

    <template v-if="current">
      <h2 class="game-q">{{ current.prompt }}</h2>
      <div class="game-opts" role="radiogroup" :aria-label="`第 ${index + 1} 题选项`">
        <button
          v-for="(option, i) in current.options"
          :key="i"
          type="button"
          role="radio"
          class="game-opt"
          :class="{ picked: selected === i }"
          :aria-checked="selected === i"
          :disabled="submitting"
          @click="choose(i)"
        >
          <i aria-hidden="true">{{ optionLetter(i) }}</i>
          <span>{{ option }}</span>
        </button>
      </div>
      <p v-if="selected === undefined" class="game-hint">
        选择一个答案；也可以用键盘 1—4 快速选择，Enter 继续。
      </p>
      <p v-else class="game-hint">已选择 {{ optionLetter(selected) }}，提交后会看到逐题解析。</p>

      <div class="game-actions-row">
        <BaseButton variant="ghost" :disabled="index === 0 || submitting" @click="prev">
          <BaseIcon name="chevronLeft" :size="15" /> 上一题
        </BaseButton>
        <BaseButton
          v-if="!isLast"
          variant="primary"
          :disabled="selected === undefined || submitting"
          @click="next"
        >
          下一题 <BaseIcon name="chevronRight" :size="15" />
        </BaseButton>
        <BaseButton
          v-else
          variant="primary"
          :loading="submitting"
          :disabled="!allAnswered || submitting"
          @click="submit"
        >
          提交答案
        </BaseButton>
      </div>
      <p class="game-count">
        已完成 {{ answeredCount }} / {{ total }} 题
        <span v-if="isLast && !allAnswered">，还有题目未作答</span>
      </p>
    </template>
  </div>
</template>

<style scoped>
.game-play {
  display: flex;
  flex-direction: column;
  width: 100%;
}

.game-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}

.game-dots {
  display: flex;
  gap: 6px;
  flex-wrap: nowrap;
}

.game-dots i {
  width: 26px;
  height: 4px;
  border-radius: 999px;
  background: var(--line);
  transition: background 0.2s ease;
}

.game-dots i.done {
  background: #ddbba4;
}

.game-dots i.on {
  background: var(--accent);
}

.game-step {
  font-size: 11.5px;
  color: var(--ink-3);
  white-space: nowrap;
}

.game-progress {
  margin-bottom: 22px;
}

.game-q {
  font-family: var(--serif);
  font-size: 22px;
  line-height: 1.5;
  margin-bottom: 20px;
}

.game-opts {
  display: flex;
  flex-direction: column;
  gap: 9px;
  margin-bottom: 16px;
}

.game-opt {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 16px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: #fffdfa;
  text-align: left;
  font-size: 13.5px;
  color: var(--ink);
  transition: border-color 0.15s ease, background 0.15s ease, transform 0.1s ease;
}

.game-opt:hover:not(:disabled) {
  border-color: #ddbfa8;
  background: #fff9f4;
}

.game-opt:active:not(:disabled) {
  transform: translateY(1px);
}

.game-opt:disabled {
  cursor: default;
  opacity: 0.85;
}

.game-opt.picked {
  border-color: var(--accent);
  background: var(--accent-soft);
}

.game-opt i {
  width: 24px;
  height: 24px;
  border-radius: 7px;
  background: var(--sand);
  display: grid;
  place-items: center;
  font-style: normal;
  font-size: 11.5px;
  color: var(--ink-2);
  flex: 0 0 auto;
}

.game-opt.picked i {
  background: var(--accent);
  color: #fff;
}

.game-hint {
  font-size: 12px;
  color: var(--ink-3);
  margin-bottom: 16px;
}

.game-actions-row {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.game-actions-row :deep(.btn:last-child) {
  margin-left: auto;
}

.game-count {
  margin-top: 12px;
  font-size: 11.5px;
  color: var(--ink-3);
  text-align: right;
}

@media (max-width: 700px) {
  .game-q {
    font-size: 19px;
  }

  .game-opt {
    min-height: 44px;
  }

  .game-actions-row {
    flex-direction: column;
  }

  .game-actions-row :deep(.btn) {
    width: 100%;
    margin-left: 0;
    height: 44px;
  }

  .game-dots i {
    width: 20px;
  }
}
</style>
