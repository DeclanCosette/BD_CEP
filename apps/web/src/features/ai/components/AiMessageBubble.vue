<script setup lang="ts">
import { computed } from 'vue';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import AiCitationCard from './AiCitationCard.vue';
import AiFeedback from './AiFeedback.vue';
import type { AiCitation, AiFeedbackReason, AiMessage } from '../api';

const props = defineProps<{
  message: AiMessage;
  ownerName?: string | null;
  streaming?: boolean;
  feedbackPending?: boolean;
  debug?: boolean;
}>();

const emit = defineEmits<{
  feedback: [payload: { helpful: boolean; reason?: AiFeedbackReason | null }];
  retry: [];
  openCitation: [citation: AiCitation];
}>();

const isUser = computed(() => props.message.role === 'user');
const isFailed = computed(
  () => props.message.status === 'failed' || props.message.finishReason === 'upstream_error',
);
const isRefused = computed(
  () => props.message.status === 'refused' || props.message.finishReason === 'refused',
);
const showCitations = computed(() => !isUser.value && props.message.citations.length > 0);
const showFeedback = computed(
  () => !isUser.value && !props.streaming && props.message.status === 'completed',
);

const text = computed(() => props.message.content || (props.streaming ? '' : '（无内容）'));

async function copy() {
  try {
    await navigator.clipboard.writeText(props.message.content);
  } catch {
    /* 剪贴板不可用时静默失败 */
  }
}
</script>

<template>
  <div class="ai-msg" :class="{ 'ai-msg--user': isUser }">
    <BaseAvatar v-if="!isUser" name="AI" seed="bd-ai" size="sm" class="ai-msg__avatar" />
    <div class="ai-msg__body">
      <div class="ai-msg__bubble" :class="{ 'ai-msg__bubble--user': isUser }">
        <p v-if="text" class="ai-msg__text">{{ text }}</p>
        <span v-else class="typing" aria-label="正在生成回答">
          <i /><i /><i />
        </span>
      </div>

      <p v-if="debug" class="ai-msg__debug">
        id {{ message.id.slice(0, 8) }} · {{ message.status }} · {{ message.latencyMs ?? 0 }}ms
      </p>

      <div v-if="showCitations" class="ai-msg__sources">
        <AiCitationCard
          v-for="citation in message.citations"
          :key="citation.citationId"
          :citation="citation"
          @open="emit('openCitation', $event)"
        />
      </div>

      <div v-if="isFailed || isRefused" class="ai-msg__error">
        <BaseIcon name="info" :size="15" />
        <span>
          {{ isRefused ? '这个问题超出了知识库范围，暂时无法回答。' : '回答生成失败，请重试。' }}
        </span>
        <BaseButton v-if="isFailed" size="sm" variant="ghost" @click="emit('retry')">重试</BaseButton>
      </div>

      <div v-if="!isUser" class="ai-msg__foot">
        <AiFeedback
          v-if="showFeedback"
          :feedback="message.feedback"
          :pending="feedbackPending"
          @submit="emit('feedback', $event)"
        />
        <span v-else class="ai-msg__spacer" />
        <button type="button" class="ai-msg__copy" :aria-label="'复制回答'" @click="copy">
          <BaseIcon name="copy" :size="13" />
          复制
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.ai-msg {
  display: flex;
  gap: 9px;
  max-width: 86%;
}

.ai-msg--user {
  margin-left: auto;
  flex-direction: row-reverse;
}

.ai-msg__avatar {
  flex: 0 0 auto;
  margin-top: 2px;
}

.ai-msg__body {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ai-msg__bubble {
  padding: 11px 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  box-shadow: var(--sh-1);
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink);
  word-break: break-word;
}

.ai-msg__bubble--user {
  background: var(--accent);
  border-color: var(--accent);
  color: #fff;
}

.ai-msg__text {
  margin: 0;
  white-space: pre-wrap;
}

.ai-msg__debug {
  font-size: 10.5px;
  color: var(--ink-3);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}

.ai-msg__sources {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
}

.ai-msg__error {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 9px 12px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
}

.ai-msg__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  min-height: 22px;
}

.ai-msg__spacer {
  flex: 1 1 auto;
}

.ai-msg__copy {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 11.5px;
  color: var(--ink-3);
  opacity: 0;
  transition: opacity 0.16s ease;
}

.ai-msg:hover .ai-msg__copy,
.ai-msg__copy:focus-visible {
  opacity: 1;
}

.ai-msg__copy:hover {
  color: var(--accent-d);
}

.typing {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 18px;
}

.typing i {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--ink-3);
  animation: ai-blink 1.2s infinite ease-in-out;
}

.typing i:nth-child(2) {
  animation-delay: 0.2s;
}

.typing i:nth-child(3) {
  animation-delay: 0.4s;
}

@keyframes ai-blink {
  0%,
  80%,
  100% {
    opacity: 0.25;
  }
  40% {
    opacity: 1;
  }
}

@media (max-width: 700px) {
  .ai-msg {
    max-width: 94%;
  }

  .ai-msg__copy {
    opacity: 1;
  }
}
</style>
