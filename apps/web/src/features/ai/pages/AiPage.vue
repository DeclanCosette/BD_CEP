<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { ApiError } from '@/api/client';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  createConversation,
  deleteConversation,
  exportConversation,
  getAiHealth,
  getConversation,
  listConversations,
  sendMessageStream,
  submitFeedback,
  type AiConversationSummary,
  type AiFeedbackReason,
  type AiHealth,
  type AiMessage,
} from '../api';
import AiHistoryDrawer from '../components/AiHistoryDrawer.vue';
import AiInput from '../components/AiInput.vue';
import AiMessageList from '../components/AiMessageList.vue';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { can } = usePermission();

/** v1.0：推荐问题来自后台 AI 配置（16 模块 2.2 / 5.9），由 `/ai/health` 下发。 */

const MAX_MESSAGES = 100;

const conversationId = computed(() => {
  const raw = route.params.conversationId;
  return typeof raw === 'string' && raw ? raw : null;
});

const canAsk = computed(() => can('ai.ask'));
const canHistory = computed(() => can('ai.history.read'));

const health = ref<AiHealth | null>(null);
const messages = ref<AiMessage[]>([]);
const conversationTitle = ref('AI 咨询解答');
const loadingConversation = ref(false);
const conversationError = ref<string | null>(null);
const nextCursor = ref<string | null>(null);
const loadingOlder = ref(false);
/** 程序化跳转新建的会话：跳过自动加载，保留乐观消息。 */
let skipLoadFor: string | null = null;

const streaming = ref(false);
const streamError = ref<string | null>(null);
const feedbackPendingId = ref<string | null>(null);
const lastQuestion = ref<string | null>(null);

const drawerOpen = ref(false);
const conversations = ref<AiConversationSummary[]>([]);
const conversationsLoading = ref(false);
const conversationsError = ref(false);
const conversationsCursor = ref<string | null>(null);
const conversationsHasMore = ref(false);
const conversationsLoadingMore = ref(false);

const inputRef = ref<InstanceType<typeof AiInput> | null>(null);
let abortController: AbortController | null = null;
let deltaBuffer = '';
let deltaFrame: number | null = null;
let optimisticSeq = 0;

const debug = computed(() => import.meta.env.DEV && route.query.debug === '1');

const aiDisabled = computed(() => health.value !== null && health.value.enabled === false);
const starters = computed(() => health.value?.starters ?? []);
const canSend = computed(() => canAsk.value && !streaming.value && !aiDisabled.value);

// ------------------------------------------------------------------ 会话

async function loadConversations(reset = false) {
  if (!canHistory.value) return;
  if (reset) {
    conversations.value = [];
    conversationsCursor.value = null;
    conversationsHasMore.value = false;
  }
  conversationsLoading.value = conversations.value.length === 0;
  conversationsLoadingMore.value = !conversationsLoading.value;
  conversationsError.value = false;
  try {
    const page = await listConversations({
      cursor: conversationsCursor.value ?? undefined,
      limit: 20,
    });
    conversations.value = [...conversations.value, ...page.items];
    conversationsCursor.value = page.nextCursor;
    conversationsHasMore.value = Boolean(page.nextCursor);
  } catch {
    conversationsError.value = true;
  } finally {
    conversationsLoading.value = false;
    conversationsLoadingMore.value = false;
  }
}

function openDrawer() {
  drawerOpen.value = true;
  if (conversations.value.length === 0 && !conversationsLoading.value) void loadConversations(true);
}

async function selectConversation(id: string) {
  drawerOpen.value = false;
  if (id === conversationId.value) return;
  await router.push({ name: 'ai-conversation', params: { conversationId: id } });
}

async function removeConversation(id: string) {
  try {
    await deleteConversation(id);
    conversations.value = conversations.value.filter((item) => item.id !== id);
    toast.success('会话已删除');
    if (id === conversationId.value) await startNewConversation();
  } catch {
    toast.error('删除失败，请稍后重试');
  }
}

async function startNewConversation() {
  abortStream();
  messages.value = [];
  nextCursor.value = null;
  conversationError.value = null;
  streamError.value = null;
  conversationTitle.value = 'AI 咨询解答';
  if (conversationId.value) await router.push({ name: 'ai' });
  await nextTick();
  inputRef.value?.focus();
}

async function loadConversation() {
  const id = conversationId.value;
  if (!id) {
    messages.value = [];
    nextCursor.value = null;
    conversationError.value = null;
    return;
  }
  if (skipLoadFor === id) {
    skipLoadFor = null;
    return;
  }
  loadingConversation.value = true;
  conversationError.value = null;
  try {
    const detail = await getConversation(id, { limit: 50 });
    conversationTitle.value = detail.title || 'AI 咨询解答';
    messages.value = detail.messages;
    nextCursor.value = detail.nextCursor;
    if (detail.messages.some((message) => message.status === 'streaming')) {
      streamError.value = '上次回答生成中断，可以重新提问。';
    }
  } catch (error) {
    messages.value = [];
    nextCursor.value = null;
    conversationError.value =
      error instanceof ApiError && error.status === 404
        ? '会话不存在或已删除'
        : '会话暂时没有加载出来，请稍后重试';
  } finally {
    loadingConversation.value = false;
  }
}

async function loadOlder() {
  const id = conversationId.value;
  if (!id || !nextCursor.value || loadingOlder.value) return;
  loadingOlder.value = true;
  const previousHeight = document.querySelector('.ai-stream')?.scrollHeight ?? 0;
  try {
    const detail = await getConversation(id, { cursor: nextCursor.value, limit: 30 });
    messages.value = [...detail.messages, ...messages.value].slice(-MAX_MESSAGES);
    nextCursor.value = detail.nextCursor;
    await nextTick();
    const scroller = document.querySelector('.ai-stream');
    if (scroller) scroller.scrollTop = scroller.scrollHeight - previousHeight;
  } catch {
    toast.warn('更早的消息暂时没有加载出来');
  } finally {
    loadingOlder.value = false;
  }
}

// ------------------------------------------------------------------ 发送

function appendAssistantDelta(text: string) {
  const last = messages.value[messages.value.length - 1];
  if (!last || last.role !== 'assistant') return;
  last.content += text;
}

function flushDelta() {
  if (deltaFrame !== null) cancelAnimationFrame(deltaFrame);
  deltaFrame = null;
  if (!deltaBuffer) return;
  appendAssistantDelta(deltaBuffer);
  deltaBuffer = '';
}

function abortStream() {
  if (abortController) {
    abortController.abort();
    abortController = null;
  }
  if (deltaFrame !== null) {
    cancelAnimationFrame(deltaFrame);
    deltaFrame = null;
  }
  deltaBuffer = '';
  streaming.value = false;
}

async function ensureConversation(): Promise<string | null> {
  if (conversationId.value) return conversationId.value;
  try {
    const created = await createConversation();
    if (!created?.id) return null;
    skipLoadFor = created.id;
    await router.replace({ name: 'ai-conversation', params: { conversationId: created.id } });
    conversationTitle.value = created.title || 'AI 咨询解答';
    return created.id;
  } catch {
    toast.error('新建会话失败，请稍后重试');
    return null;
  }
}

async function send(text: string) {
  const content = text.trim();
  if (!content || streaming.value || !canAsk.value) return;
  if (health.value === null) await loadHealth();
  if (aiDisabled.value) {
    toast.warn('AI 咨询助手当前未启用，可以先在问答或搜索中查找内容');
    return;
  }
  if (Array.from(content).length > 1000) {
    toast.warn('问题不能超过 1000 字');
    return;
  }

  const id = await ensureConversation();
  if (!id) return;

  streamError.value = null;
  lastQuestion.value = content;
  const stamp = new Date().toISOString();
  const seq = ++optimisticSeq;

  messages.value = [
    ...messages.value.slice(-MAX_MESSAGES),
    {
      id: `local-user-${seq}`,
      conversationId: id,
      role: 'user',
      content,
      status: 'completed',
      finishReason: null,
      partial: false,
      errorCode: null,
      citations: [],
      feedback: null,
      tokens: null,
      latencyMs: null,
      model: null,
      createdAt: stamp,
    },
    {
      id: `local-assistant-${seq}`,
      conversationId: id,
      role: 'assistant',
      content: '',
      status: 'streaming',
      finishReason: null,
      partial: false,
      errorCode: null,
      citations: [],
      feedback: null,
      tokens: null,
      latencyMs: null,
      model: null,
      createdAt: stamp,
    },
  ];

  streaming.value = true;
  abortController = new AbortController();

  try {
    await sendMessageStream(
      id,
      content,
      {
        onMeta: (meta) => {
          if (meta.messageId) {
            const placeholder = messages.value[messages.value.length - 1];
            if (placeholder) placeholder.id = meta.messageId;
          }
        },
        onDelta: (delta) => {
          deltaBuffer += delta.text;
          if (deltaFrame === null) {
            deltaFrame = requestAnimationFrame(() => {
              deltaFrame = null;
              if (!deltaBuffer) return;
              appendAssistantDelta(deltaBuffer);
              deltaBuffer = '';
            });
          }
        },
        onCitation: (citation) => {
          const target = messages.value[messages.value.length - 1];
          if (!target) return;
          target.citations = [...target.citations, citation];
        },
        onDone: (done) => {
          flushDelta();
          const target = messages.value[messages.value.length - 1];
          if (target) {
            target.status = done.finishReason === 'refused' ? 'refused' : 'completed';
            target.finishReason = done.finishReason;
            target.partial = done.partial;
            target.latencyMs = done.latencyMs;
            target.tokens = done.usage?.totalTokens ?? null;
          }
          streaming.value = false;
          if (canHistory.value) void loadConversations(true);
        },
        onStreamError: (error) => {
          flushDelta();
          const target = messages.value[messages.value.length - 1];
          if (target) {
            target.status = 'failed';
            target.errorCode = error.code;
          }
          streamError.value = error.message || '回答生成失败，请重试';
          streaming.value = false;
        },
        onError: (error) => {
          flushDelta();
          const target = messages.value[messages.value.length - 1];
          if (target) {
            target.status = 'failed';
            target.errorCode = error.code;
          }
          streamError.value =
            error.status === 429 ? '提问太频繁，请稍后再试。' : error.message || '回答生成失败，请重试';
          streaming.value = false;
        },
      },
      abortController.signal,
    );
  } catch (error) {
    flushDelta();
    const target = messages.value[messages.value.length - 1];
    if (target && target.status === 'streaming') {
      target.status = 'failed';
      target.errorCode = error instanceof ApiError ? error.code : 'NETWORK_ERROR';
    }
    streamError.value =
      error instanceof ApiError
        ? error.message
        : '连接中断，请点击重试重新生成。';
  } finally {
    streaming.value = false;
    abortController = null;
  }
}

function retry() {
  if (!lastQuestion.value || streaming.value) return;
  const failed = messages.value[messages.value.length - 1];
  if (failed && failed.role === 'assistant' && failed.status === 'failed') {
    messages.value = messages.value.slice(0, -1);
  }
  const question = lastQuestion.value;
  const lastUser = messages.value[messages.value.length - 1];
  if (lastUser?.role === 'user' && lastUser.content === question) {
    messages.value = messages.value.slice(0, -1);
  }
  void send(question);
}

function stop() {
  abortStream();
  const target = messages.value[messages.value.length - 1];
  if (target && target.role === 'assistant' && target.status === 'streaming') {
    target.status = 'completed';
    target.finishReason = 'cancelled';
    target.partial = true;
  }
}

// ------------------------------------------------------------------ 反馈 / 引用 / 导出

async function onFeedback(payload: {
  messageId: string;
  helpful: boolean;
  reason?: AiFeedbackReason | null;
}) {
  if (payload.messageId.startsWith('local-')) return;
  feedbackPendingId.value = payload.messageId;
  try {
    const result = await submitFeedback(payload.messageId, payload.helpful, payload.reason);
    const target = messages.value.find((message) => message.id === payload.messageId);
    if (target) {
      target.feedback = {
        value: result.value,
        reason: result.reason,
        reasonText: result.reasonText,
        updatedAt: result.updatedAt,
      };
    }
  } catch {
    toast.error('反馈提交失败，请稍后重试');
  } finally {
    feedbackPendingId.value = null;
  }
}

function openCitation(citation: { url: string | null; title: string }) {
  if (!citation.url) {
    toast.warn('这条来源暂不支持跳转');
    return;
  }
  if (citation.url.startsWith('/')) {
    void router.push(citation.url);
    return;
  }
  if (/^https?:\/\//i.test(citation.url)) {
    window.open(citation.url, '_blank', 'noopener,noreferrer');
    return;
  }
  toast.warn('来源链接不可用');
}

async function onExport() {
  const id = conversationId.value;
  if (!id) return;
  try {
    const markdown = await exportConversation(id);
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ai-conversation-${id.slice(0, 8)}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
  } catch {
    toast.error('导出失败，请稍后重试');
  }
}

// ------------------------------------------------------------------ 生命周期

async function loadHealth() {
  try {
    health.value = await getAiHealth();
  } catch {
    health.value = null;
  }
}

/** 首页 Hero 的「问 AI 一句」跳转过来时带 `?q=`，进入后自动提问并清掉查询串。 */
async function consumePendingQuestion() {
  if (!route.query.q) return;
  const q = String(route.query.q).trim();
  await router.replace({ path: route.path, query: {} });
  if (!q) return;
  await nextTick();
  void send(q);
}

onMounted(async () => {
  void loadHealth();
  await loadConversation();
  void consumePendingQuestion();
});

watch(conversationId, () => void loadConversation());

onBeforeUnmount(abortStream);
</script>

<template>
  <div class="ai-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">AI · 内部知识助手</p>
        <h1 class="page-title">AI 咨询解答</h1>
        <p class="page-desc">问一句就有答案，并告诉你答案出自哪份文档。找不到时，会建议你去问人。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canHistory" variant="ghost" @click="openDrawer">
          <BaseIcon name="clock" :size="16" />
          历史会话
        </BaseButton>
        <BaseButton v-if="canHistory && conversationId" variant="ghost" @click="onExport">
          <BaseIcon name="share" :size="16" />
          导出
        </BaseButton>
        <BaseButton v-if="conversationId" variant="ghost" @click="startNewConversation">
          <BaseIcon name="plus" :size="16" />
          新对话
        </BaseButton>
      </div>
    </header>

    <div v-if="!canAsk" class="card ai-page__denied">
      <BaseEmpty
        title="没有访问权限"
        desc="AI 咨询需要 ai.ask 权限，可以联系管理员开通。"
        icon="lock"
      />
    </div>

    <template v-else>
      <p v-if="aiDisabled" class="ai-page__banner ai-page__banner--gold">
        <BaseIcon name="info" :size="15" />
        <span>
          AI 咨询助手当前未启用。你可以先在「问答」或「搜索」中查找相关内容，或联系管理员启用。
        </span>
        <router-link class="ai-page__link" to="/qa">去问答</router-link>
        <router-link class="ai-page__link" to="/search">去搜索</router-link>
      </p>
      <p v-else-if="health && health.status === 'degraded'" class="ai-page__banner">
        <BaseIcon name="info" :size="15" />
        <span>部分检索能力暂时降级，回答可能不够完整。</span>
      </p>

      <div class="ai-wrap">
        <section class="ai-main" aria-label="AI 对话">
          <header class="ai-head">
            <span class="ai-head__avatar"><BaseIcon name="ai" :size="18" /></span>
            <div class="ai-head__text">
              <p class="ai-head__title">{{ conversationTitle }}</p>
              <p class="ai-head__sub">基于知识库 · 回答附出处</p>
            </div>
            <div class="ai-head__actions">
              <button
                v-if="canHistory"
                type="button"
                class="ai-head__btn"
                @click="openDrawer"
              >
                历史
              </button>
              <button
                v-if="conversationId"
                type="button"
                class="ai-head__btn"
                @click="startNewConversation"
              >
                清空
              </button>
            </div>
          </header>

          <div v-if="conversationError" class="ai-main__state">
            <BaseEmpty :title="conversationError" desc="可以新建一个对话继续提问。" icon="message">
              <BaseButton size="sm" variant="ghost" @click="startNewConversation">新建对话</BaseButton>
            </BaseEmpty>
          </div>

          <div v-else-if="loadingConversation" class="ai-main__skeleton">
            <BaseSkeleton height="64px" :count="3" rounded="12px" />
          </div>

          <template v-else>
            <AiMessageList
              :messages="messages"
              :starters="starters"
              :streaming="streaming"
              :loading="false"
              :error="streamError"
              :debug="debug"
              :feedback-pending-id="feedbackPendingId"
              :has-more="Boolean(nextCursor)"
              :loading-more="loadingOlder"
              @feedback="onFeedback"
              @retry="retry"
              @open-citation="openCitation"
              @load-more="loadOlder"
              @pick-starter="send"
            />

            <AiInput
              ref="inputRef"
              :disabled="!canSend && !streaming"
              :streaming="streaming"
              @send="send"
              @stop="stop"
            />
          </template>
        </section>
      </div>
    </template>

    <AiHistoryDrawer
      :open="drawerOpen"
      :items="conversations"
      :loading="conversationsLoading"
      :error="conversationsError"
      :active-id="conversationId"
      :has-more="conversationsHasMore"
      :loading-more="conversationsLoadingMore"
      @close="drawerOpen = false"
      @select="selectConversation"
      @remove="removeConversation"
      @load-more="loadConversations(false)"
      @retry="loadConversations(true)"
      @create="startNewConversation(); drawerOpen = false"
    />
  </div>
</template>

<style scoped>
.ai-page__denied {
  padding: 28px 24px;
}

.ai-page__banner {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 14px;
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
}

.ai-page__banner--gold {
  background: var(--gold-soft, #f6eddc);
  border-color: var(--gold, #b4873f);
}

.ai-page__link {
  color: var(--accent-d, #9c4f30);
  text-decoration: underline;
  text-underline-offset: 2px;
}

.ai-wrap {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
}

.ai-main {
  display: flex;
  flex-direction: column;
  height: 620px;
  overflow: hidden;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--card);
  box-shadow: var(--sh-1);
}

.ai-head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line-soft);
  background: var(--card);
}

.ai-head__avatar {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 10px;
  background: var(--accent-soft, #f7ece6);
  color: var(--accent-d, #9c4f30);
}

.ai-head__text {
  flex: 1 1 auto;
  min-width: 0;
}

.ai-head__title {
  font-size: 13px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ai-head__sub {
  font-size: 10.5px;
  color: var(--ink-3);
}

.ai-head__actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.ai-head__btn {
  padding: 6px 10px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--accent-d, #9c4f30);
}

.ai-head__btn:hover {
  background: var(--accent-soft, #f7ece6);
}

.ai-main__state {
  flex: 1 1 auto;
  display: grid;
  place-items: center;
  padding: 24px;
}

.ai-main__skeleton {
  flex: 1 1 auto;
  padding: 20px;
}

@media (max-width: 1180px) {
  .ai-main {
    height: 560px;
  }
}

@media (max-width: 700px) {
  .ai-main {
    height: calc(100dvh - 220px);
    min-height: 420px;
    border-radius: var(--r);
  }

  .ai-head {
    padding: 10px 14px;
  }
}
</style>
