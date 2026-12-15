<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import type { AiCitation, AiFeedbackReason, AiMessage } from '../api';
import AiMessageBubble from './AiMessageBubble.vue';
import AiStarterGrid from './AiStarterGrid.vue';

const props = defineProps<{
  messages: AiMessage[];
  starters: string[];
  streaming: boolean;
  loading?: boolean;
  error?: string | null;
  ownerName?: string | null;
  debug?: boolean;
  feedbackPendingId?: string | null;
  hasMore?: boolean;
  loadingMore?: boolean;
}>();

const emit = defineEmits<{
  feedback: [payload: { messageId: string; helpful: boolean; reason?: AiFeedbackReason | null }];
  retry: [];
  openCitation: [citation: AiCitation];
  loadMore: [];
  pickStarter: [question: string];
}>();

const scroller = ref<HTMLElement | null>(null);
const atBottom = ref(true);
const newCount = ref(0);

function nearBottom(): boolean {
  const el = scroller.value;
  if (!el) return true;
  return el.scrollHeight - el.scrollTop - el.clientHeight < 80;
}

function scrollToBottom(smooth = true) {
  const el = scroller.value;
  if (!el) return;
  el.scrollTo({ top: el.scrollHeight, behavior: smooth ? 'smooth' : 'auto' });
  newCount.value = 0;
}

function onScroll() {
  atBottom.value = nearBottom();
  if (atBottom.value) newCount.value = 0;
  if (scroller.value && scroller.value.scrollTop < 40 && props.hasMore && !props.loadingMore) {
    emit('loadMore');
  }
}

watch(
  () => props.messages.length,
  async (next, prev) => {
    await nextTick();
    if (next <= prev || nearBottom()) scrollToBottom(false);
    else newCount.value += next - prev;
  },
);

watch(
  () => props.streaming,
  async (value) => {
    if (!value) return;
    await nextTick();
    if (nearBottom()) scrollToBottom(false);
  },
);

onBeforeUnmount(() => {
  /* 滚动容器随组件卸载 */
});

const showStarters = computed(() => props.messages.length === 0 && !props.loading);
const compactStarters = computed(() => props.messages.length > 0 && props.messages.length < 3);
</script>

<template>
  <div ref="scroller" class="ai-stream" @scroll.passive="onScroll">
    <div v-if="loading" class="ai-stream__loading">
      <span class="ai-stream__welcome">正在加载会话…</span>
    </div>

    <template v-else>
      <div v-if="messages.length === 0" class="ai-stream__empty">
        <span class="ai-stream__avatar"><BaseIcon name="ai" :size="20" /></span>
        <p class="ai-stream__welcome">你好，我是半岛 AI 助手。问一句就有答案，并告诉你答案出自哪份文档。</p>
        <p class="ai-stream__hint">找不到时会建议你去问答区提问。</p>
        <AiStarterGrid v-if="starters.length > 0" :items="starters" @pick="emit('pickStarter', $event)" />
      </div>

      <div v-else class="ai-stream__list">
        <AiMessageBubble
          v-for="(message, index) in messages"
          :key="message.id"
          :message="message"
          :owner-name="ownerName"
          :debug="debug"
          :streaming="streaming && index === messages.length - 1 && message.role === 'assistant'"
          :feedback-pending="feedbackPendingId === message.id"
          @feedback="emit('feedback', { messageId: message.id, ...$event })"
          @retry="emit('retry')"
          @open-citation="emit('openCitation', $event)"
        />

        <div v-if="compactStarters && starters.length > 0 && !streaming" class="ai-stream__sugs">
          <AiStarterGrid compact :items="starters.slice(0, 3)" @pick="emit('pickStarter', $event)" />
        </div>
      </div>

      <div v-if="error" class="ai-stream__error">
        <BaseIcon name="info" :size="15" />
        <span>{{ error }}</span>
      </div>
    </template>

    <button
      v-if="!atBottom"
      type="button"
      class="ai-stream__jump"
      @click="scrollToBottom()"
    >
      <BaseIcon name="chevronDown" :size="14" />
      {{ newCount > 0 ? `${newCount} 条新消息` : '回到底部' }}
    </button>
  </div>
</template>

<style scoped>
.ai-stream {
  position: relative;
  flex: 1 1 auto;
  min-height: 0;
  overflow-y: auto;
  padding: 20px;
  background: var(--bg);
  scroll-behavior: smooth;
}

.ai-stream__loading,
.ai-stream__empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  min-height: 100%;
  text-align: center;
}

.ai-stream__avatar {
  display: grid;
  place-items: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  background: var(--sand);
  color: var(--accent-d, #9c4f30);
}

.ai-stream__welcome {
  max-width: 440px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink);
}

.ai-stream__hint {
  margin-bottom: 8px;
  font-size: 12px;
  color: var(--ink-3);
}

.ai-stream__list {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.ai-stream__sugs {
  padding-top: 2px;
}

.ai-stream__error {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 12px;
  padding: 9px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
}

.ai-stream__jump {
  position: sticky;
  bottom: 8px;
  left: 50%;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 10px auto 0;
  padding: 5px 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  box-shadow: var(--sh-1);
  font-size: 12px;
  color: var(--ink-2);
  transform: translateX(0);
}
</style>
