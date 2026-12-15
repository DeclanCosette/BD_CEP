<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import { FEEDBACK_REASONS, type AiFeedback, type AiFeedbackReason } from '../api';

const props = defineProps<{
  feedback: AiFeedback | null;
  pending?: boolean;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  submit: [payload: { helpful: boolean; reason?: AiFeedbackReason | null }];
}>();

const localHelpful = ref<boolean | null>(null);
const showReasons = ref(false);
const reason = ref<AiFeedbackReason | null>(null);

watch(
  () => props.feedback,
  (value) => {
    localHelpful.value = value ? value.value === 'helpful' : null;
    reason.value = value?.reason ?? null;
  },
  { immediate: true },
);

const currentValue = computed<'helpful' | 'unhelpful' | null>(() =>
  localHelpful.value === null ? null : localHelpful.value ? 'helpful' : 'unhelpful',
);

function pick(helpful: boolean) {
  if (props.pending || props.disabled) return;
  localHelpful.value = helpful;
  if (helpful) {
    showReasons.value = false;
    reason.value = null;
    emit('submit', { helpful: true, reason: null });
    return;
  }
  showReasons.value = true;
}

function pickReason(item: AiFeedbackReason) {
  reason.value = item;
  emit('submit', { helpful: false, reason: item });
  showReasons.value = false;
}
</script>

<template>
  <div class="ai-feedback">
    <span class="ai-feedback__label">这条回答</span>
    <button
      type="button"
      class="ai-feedback__btn"
      :class="{ 'is-active': currentValue === 'helpful' }"
      :disabled="pending || disabled"
      @click="pick(true)"
    >
      <BaseIcon name="check" :size="13" />
      有用
    </button>
    <button
      type="button"
      class="ai-feedback__btn"
      :class="{ 'is-active': currentValue === 'unhelpful' }"
      :disabled="pending || disabled"
      @click="pick(false)"
    >
      <BaseIcon name="flag" :size="13" />
      没用
    </button>

    <div v-if="showReasons" class="ai-feedback__reasons">
      <button
        v-for="item in FEEDBACK_REASONS"
        :key="item.key"
        type="button"
        class="ai-feedback__reason"
        :class="{ 'is-active': reason === item.key }"
        @click="pickReason(item.key)"
      >
        {{ item.label }}
      </button>
    </div>
  </div>
</template>

<style scoped>
.ai-feedback {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11.5px;
}

.ai-feedback__label {
  color: var(--ink-3);
}

.ai-feedback__btn {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 2px 7px;
  border-radius: 6px;
  color: var(--accent-d, #9c4f30);
  transition: background 0.16s ease;
}

.ai-feedback__btn:hover:not(:disabled) {
  background: var(--accent-soft, #f7ece6);
}

.ai-feedback__btn.is-active {
  background: var(--accent-soft, #f7ece6);
  font-weight: 500;
}

.ai-feedback__btn:disabled {
  opacity: 0.5;
}

.ai-feedback__reasons {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  width: 100%;
}

.ai-feedback__reason {
  padding: 2px 8px;
  border: 1px solid var(--line);
  border-radius: 999px;
  font-size: 11px;
  color: var(--ink-2);
}

.ai-feedback__reason:hover {
  border-color: var(--accent);
}

.ai-feedback__reason.is-active {
  border-color: var(--accent);
  background: var(--accent-soft, #f7ece6);
  color: var(--accent-d, #9c4f30);
}
</style>
