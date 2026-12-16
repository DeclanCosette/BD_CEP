<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';

const props = withDefaults(
  defineProps<{
    disabled?: boolean;
    streaming?: boolean;
    placeholder?: string;
    maxlength?: number;
  }>(),
  { disabled: false, streaming: false, placeholder: '问一句，比如：报销单据丢了怎么办', maxlength: 1000 },
);

const emit = defineEmits<{ send: [text: string]; stop: [] }>();

const draft = ref('');
const composing = ref(false);
const input = ref<HTMLTextAreaElement | null>(null);

const length = computed(() => Array.from(draft.value).length);
const trimmed = computed(() => draft.value.trim());
const overLimit = computed(() => length.value > props.maxlength);
const canSend = computed(
  () => !props.disabled && !props.streaming && trimmed.value.length > 0 && !overLimit.value,
);
const remaining = computed(() => Math.max(0, props.maxlength - length.value));

function resize() {
  const el = input.value;
  if (!el) return;
  el.style.height = 'auto';
  el.style.height = `${Math.min(el.scrollHeight, 120)}px`;
}

async function onInput() {
  await nextTick();
  resize();
}

function submit() {
  if (!canSend.value || composing.value) return;
  emit('send', trimmed.value);
  draft.value = '';
  void nextTick(resize);
}

function onKeydown(event: KeyboardEvent) {
  if (event.key !== 'Enter' || event.shiftKey || composing.value) return;
  event.preventDefault();
  if (props.streaming) return;
  submit();
}

function onCompositionStart() {
  composing.value = true;
}

function onCompositionEnd() {
  composing.value = false;
}

function focus() {
  input.value?.focus();
}

defineExpose({ focus });
</script>

<template>
  <div class="ai-input">
    <label class="ai-input__box">
      <textarea
        ref="input"
        v-model="draft"
        class="ai-input__field"
        :placeholder="placeholder"
        :disabled="disabled"
        rows="1"
        :maxlength="maxlength + 50"
        :aria-invalid="overLimit ? 'true' : undefined"
        @input="onInput"
        @keydown="onKeydown"
        @compositionstart="onCompositionStart"
        @compositionend="onCompositionEnd"
      />
      <span class="ai-input__meta">
        <span v-if="overLimit" class="ai-input__over">超出 {{ length - maxlength }} 字</span>
        <span v-else>{{ remaining }} 字</span>
      </span>
    </label>

    <button
      v-if="streaming"
      type="button"
      class="ai-input__send ai-input__send--stop"
      aria-label="停止生成"
      @click="emit('stop')"
    >
      <span class="ai-input__stop" />
    </button>
    <button
      v-else
      type="button"
      class="ai-input__send"
      :disabled="!canSend"
      aria-label="发送"
      @click="submit"
    >
      <BaseIcon name="send" :size="17" />
    </button>
  </div>
</template>

<style scoped>
.ai-input {
  display: flex;
  align-items: flex-end;
  gap: 10px;
  padding: 12px 16px 16px;
  border-top: 1px solid var(--line-soft);
  background: var(--card);
}

.ai-input__box {
  position: relative;
  flex: 1 1 auto;
  display: block;
  min-width: 0;
}

.ai-input__field {
  display: block;
  width: 100%;
  min-height: 40px;
  max-height: 120px;
  padding: 10px 46px 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  font-family: inherit;
  font-size: 13px;
  line-height: 1.6;
  color: var(--ink);
  resize: none;
  outline: none;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.ai-input__field:focus {
  border-color: var(--accent-d, #9c4f30);
  box-shadow: 0 0 0 3px rgb(196 107 69 / 10%);
}

.ai-input__field:disabled {
  background: var(--sand);
  color: var(--ink-3);
}

.ai-input__meta {
  position: absolute;
  right: 10px;
  bottom: 9px;
  font-size: 10.5px;
  color: var(--ink-3);
  pointer-events: none;
}

.ai-input__over {
  color: var(--bad-text, #b4463b);
}

.ai-input__send {
  flex: 0 0 auto;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border-radius: 10px;
  background: var(--accent);
  color: #fff;
  transition: background 0.16s ease, transform 0.1s ease;
}

.ai-input__send:hover:not(:disabled) {
  background: var(--accent-d, #9c4f30);
}

.ai-input__send:active:not(:disabled) {
  transform: scale(0.98);
}

.ai-input__send:disabled {
  background: var(--line);
  color: var(--ink-3);
  cursor: not-allowed;
}

.ai-input__send--stop {
  background: var(--ink-2);
}

.ai-input__stop {
  width: 12px;
  height: 12px;
  border-radius: 3px;
  background: #fff;
}

@media (max-width: 700px) {
  .ai-input {
    position: sticky;
    bottom: 0;
    padding-bottom: calc(12px + env(safe-area-inset-bottom));
  }
}
</style>
