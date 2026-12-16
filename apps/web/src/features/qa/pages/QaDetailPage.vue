<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { formatDate } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  acceptAnswer,
  createAnswer,
  deleteAnswer,
  deleteQuestion,
  getQuestion,
  listAnswers,
  unvoteAnswer,
  voteAnswer,
  type Answer,
  type QuestionDetail,
} from '../api';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can, isCeo } = usePermission();
const toast = useToast();

const questionId = computed(() => String(route.params.id ?? ''));
const question = ref<QuestionDetail | null>(null);
const answers = ref<Answer[]>([]);
const loading = ref(true);
const answersLoading = ref(false);
const error = ref('');
const notFound = ref(false);

const answerBody = ref('');
const answerError = ref('');
const submitting = ref(false);
const votingId = ref<string | null>(null);
const acceptingId = ref<string | null>(null);

const sortedAnswers = computed(() => {
  return [...answers.value].sort((a, b) => {
    if (a.accepted !== b.accepted) return a.accepted ? -1 : 1;
    if (a.voteCount !== b.voteCount) return b.voteCount - a.voteCount;
    return a.createdAt.localeCompare(b.createdAt);
  });
});

const isAsker = computed(() => !!question.value && question.value.author.id === session.user?.id);
const isSolved = computed(() => !!question.value?.solved);

function goBack() {
  if (window.history.length > 1) router.back();
  else void router.push('/qa');
}

async function loadQuestion() {
  loading.value = true;
  error.value = '';
  notFound.value = false;
  try {
    question.value = await getQuestion(questionId.value);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) {
      notFound.value = true;
    } else {
      error.value = e instanceof ApiError ? e.message : '加载失败，请稍后重试';
    }
  } finally {
    loading.value = false;
  }
}

async function loadAnswers() {
  if (!question.value) return;
  answersLoading.value = true;
  try {
    const page = await listAnswers(questionId.value, undefined, 100);
    answers.value = page.items;
  } catch {
    /* 回答区失败不阻断详情 */
  } finally {
    answersLoading.value = false;
  }
}

async function refresh() {
  await loadQuestion();
  await loadAnswers();
  if (route.hash.startsWith('#answer-')) {
    const target = document.getElementById(route.hash.slice(1));
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }
}

async function submitAnswer() {
  answerError.value = '';
  const body = answerBody.value.trim();
  if (!body) {
    answerError.value = '回答内容不能为空';
    return;
  }
  if (body.length > 2000) {
    answerError.value = '回答不能超过 2000 字';
    return;
  }
  submitting.value = true;
  try {
    const created = await createAnswer(questionId.value, body);
    answers.value = [...answers.value, created];
    answerBody.value = '';
    if (question.value) question.value.answerCount += 1;
    toast.success('回答已发布');
  } catch (e) {
    answerError.value = e instanceof ApiError ? e.message : '提交失败，请稍后重试';
  } finally {
    submitting.value = false;
  }
}

async function toggleVote(answer: Answer) {
  if (votingId.value) return;
  votingId.value = answer.id;
  const previous = { votedByMe: answer.votedByMe, voteCount: answer.voteCount };
  try {
    if (answer.votedByMe) {
      await unvoteAnswer(answer.id);
      answer.votedByMe = false;
      answer.voteCount = Math.max(0, answer.voteCount - 1);
    } else {
      const result = await voteAnswer(answer.id);
      answer.votedByMe = result.voted;
      answer.voteCount = result.voteCount;
    }
  } catch (e) {
    answer.votedByMe = previous.votedByMe;
    answer.voteCount = previous.voteCount;
    toast.error(e instanceof ApiError ? e.message : '操作失败，请稍后重试');
  } finally {
    votingId.value = null;
  }
}

async function accept(answer: Answer) {
  if (acceptingId.value) return;
  acceptingId.value = answer.id;
  try {
    const result = await acceptAnswer(answer.id);
    answers.value = answers.value.map((item) => ({
      ...item,
      accepted: item.id === result.acceptedAnswerId,
      canAccept: item.id !== result.acceptedAnswerId && isAsker.value,
    }));
    if (question.value) {
      question.value.solved = result.solved;
      question.value.acceptedAnswerId = result.acceptedAnswerId;
      question.value.acceptedAt = result.acceptedAt;
    }
    toast.success('已采纳该回答');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '采纳失败，请稍后重试');
  } finally {
    acceptingId.value = null;
  }
}

async function removeQuestion() {
  if (!question.value) return;
  if (!window.confirm('确定删除这个问题吗？删除后不可恢复。')) return;
  try {
    await deleteQuestion(question.value.id);
    toast.success('问题已删除');
    void router.replace('/qa');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请稍后重试');
  }
}

async function removeAnswer(answer: Answer) {
  if (!window.confirm('确定删除这条回答吗？')) return;
  try {
    await deleteAnswer(answer.id);
    answers.value = answers.value.filter((item) => item.id !== answer.id);
    if (question.value) question.value.answerCount = Math.max(0, question.value.answerCount - 1);
    toast.success('回答已删除');
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '删除失败，请稍后重试');
  }
}

onMounted(refresh);

watch(questionId, () => {
  answerBody.value = '';
  answers.value = [];
  void refresh();
});
</script>

<template>
  <div class="qa-detail">
    <button type="button" class="qa-back" @click="goBack">
      <BaseIcon name="arrowLeft" :size="15" />
      返回问答
    </button>

    <div v-if="loading" class="card card--pad qa-skeleton">
      <BaseSkeleton width="38%" height="26px" />
      <BaseSkeleton width="100%" height="14px" :count="4" />
    </div>

    <div v-else-if="notFound" class="card">
      <BaseEmpty title="找不到这个问题" desc="它可能已被删除，或你没有查看权限。" icon="qa">
        <BaseButton variant="ghost" size="sm" style="margin-top: 6px" @click="router.push('/qa')">
          返回问答
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="error" class="card qa-error" role="alert">
      <p>{{ error }}</p>
      <BaseButton size="sm" @click="refresh">重试</BaseButton>
    </div>

    <template v-else-if="question">
      <article class="qa-thread">
        <div class="qa-thread__state">
          <span class="qa-pill" :class="isSolved ? 'is-solved' : 'is-open'">
            <BaseIcon :name="isSolved ? 'check' : 'qa'" :size="14" />
            {{ isSolved ? '已解决' : '待解决' }}
          </span>
          <BaseChip v-for="tag in question.tags" :key="tag">{{ tag }}</BaseChip>
          <span v-if="question.status === 'pending'" class="qa-pill is-open">待审核</span>
          <span v-else-if="question.status === 'rejected'" class="qa-pill is-rejected">已驳回</span>
        </div>

        <h1 class="qa-thread__title">{{ question.title }}</h1>

        <div class="qa-thread__meta">
          <BaseAvatar :name="question.author.name" size="md" />
          <div>
            <p class="qa-thread__author">
              {{ question.author.name }}
              <span v-if="question.author.dept" class="muted">· {{ question.author.dept }}</span>
            </p>
            <p class="qa-thread__sub">
              {{ formatDate(question.createdAt) }} · {{ formatNumber(question.viewCount) }} 次浏览
            </p>
          </div>
          <div class="qa-thread__actions">
            <BaseButton
              v-if="question.canDelete && (isAsker || can('qa.moderate'))"
              size="sm"
              variant="danger"
              @click="removeQuestion"
            >
              删除
            </BaseButton>
          </div>
        </div>

        <div class="qa-thread__body">{{ question.body }}</div>

        <div v-if="question.status === 'rejected' && question.rejectReason" class="qa-reject">
          审核未通过：{{ question.rejectReason }}
        </div>
      </article>

      <section class="qa-answers">
        <div class="qa-answers__head">
          <h2 class="qa-answers__title">{{ question.answerCount }} 个回答</h2>
          <span v-if="isSolved" class="qa-accepted-note">
            <BaseIcon name="check" :size="14" />
            提问人已采纳
          </span>
        </div>

        <div v-if="answersLoading" class="qa-answer-skeleton">
          <BaseSkeleton width="100%" height="88px" :count="2" rounded="14px" />
        </div>

        <BaseEmpty
          v-else-if="sortedAnswers.length === 0"
          title="还没有回答，你可以是第一个"
          icon="message"
        />

        <div v-else class="qa-answer-list">
          <article
            v-for="answer in sortedAnswers"
            :id="`answer-${answer.id}`"
            :key="answer.id"
            class="qa-answer"
            :class="{ 'is-accepted': answer.accepted }"
          >
            <div class="qa-answer__head">
              <BaseAvatar :name="answer.author.name" size="sm" />
              <div class="qa-answer__author">
                <p>{{ answer.author.name }}<span v-if="answer.author.dept" class="muted"> · {{ answer.author.dept }}</span></p>
                <p class="qa-answer__date">{{ formatDate(answer.createdAt) }}</p>
              </div>
              <span v-if="answer.accepted" class="qa-accepted-badge">
                <BaseIcon name="check" :size="12" />
                已采纳
              </span>
            </div>

            <div class="qa-answer__body">{{ answer.body }}</div>

            <div class="qa-answer__foot">
              <button
                type="button"
                class="qa-vote"
                :class="{ 'is-voted': answer.votedByMe }"
                :aria-pressed="answer.votedByMe"
                :disabled="votingId === answer.id || answer.author.id === session.user?.id || isCeo"
                :title="answer.author.id === session.user?.id ? '不能给自己的回答投票' : undefined"
                @click="toggleVote(answer)"
              >
                <BaseIcon name="heart" :size="15" />
                有帮助
                <span class="qa-vote__count">{{ answer.voteCount }}</span>
              </button>

              <BaseButton
                v-if="answer.canAccept && isAsker"
                size="sm"
                variant="soft"
                :loading="acceptingId === answer.id"
                @click="accept(answer)"
              >
                采纳这个回答
              </BaseButton>
              <span v-else-if="answer.accepted" class="qa-answer__hint">已被提问人采纳</span>
              <BaseButton
                v-if="answer.canDelete"
                size="sm"
                variant="ghost"
                @click="removeAnswer(answer)"
              >
                删除
              </BaseButton>
            </div>
          </article>
        </div>

        <BaseCard v-if="can('qa.answer.create') && !isCeo" class="qa-composer" pad>
          <h3 class="qa-composer__title">写下你的回答</h3>
          <BaseTextarea
            v-model="answerBody"
            :rows="4"
            :maxlength="2000"
            :error="answerError"
            placeholder="尽量说清楚步骤、找谁、大概多久，这样下一个人也能用…"
          />
          <div class="qa-composer__foot">
            <span class="qa-composer__hint">被采纳的回答会排在最前面</span>
            <BaseButton variant="primary" :loading="submitting" @click="submitAnswer">
              发布回答
            </BaseButton>
          </div>
        </BaseCard>
      </section>

      <section v-if="question.similar.length" class="qa-similar">
        <h2 class="qa-similar__title">可能相关</h2>
        <div class="qa-similar__list">
          <router-link
            v-for="item in question.similar"
            :key="item.id"
            class="qa-similar__item"
            :to="`/qa/${item.id}`"
          >
            <span class="qa-similar__text">{{ item.title }}</span>
            <span class="muted">{{ item.answerCount }} 回答</span>
          </router-link>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
.qa-back {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 16px;
  font-size: 13px;
  color: var(--ink-3);
}

.qa-back:hover {
  color: var(--accent-d);
}

.qa-thread {
  max-width: 860px;
  margin: 0 auto;
  padding: 24px 26px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r-lg);
}

.qa-thread__state {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  margin-bottom: 12px;
}

.qa-pill {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 25px;
  padding: 0 10px;
  border-radius: 999px;
  font-size: 12px;
}

.qa-pill.is-solved {
  background: var(--olive-soft);
  color: var(--ok-text);
}

.qa-pill.is-open {
  background: var(--gold-soft);
  color: var(--warn-text);
}

.qa-pill.is-rejected {
  background: #FBEAE4;
  color: var(--bad-text);
}

.qa-thread__title {
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--ink);
}

.qa-thread__meta {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 16px;
  padding-bottom: 16px;
  border-bottom: 1px solid var(--line-soft);
}

.qa-thread__author {
  font-size: 13.5px;
  color: var(--ink);
}

.qa-thread__sub {
  font-size: 12px;
  color: var(--ink-3);
  margin-top: 2px;
}

.qa-thread__actions {
  margin-left: auto;
  display: flex;
  gap: 6px;
}

.qa-thread__body {
  margin-top: 18px;
  font-size: 14.5px;
  line-height: 1.95;
  color: #3B342C;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.qa-reject {
  margin-top: 16px;
  padding: 10px 14px;
  border-radius: 10px;
  background: #FBEAE4;
  color: var(--bad-text);
  font-size: 13px;
}

.qa-answers {
  max-width: 860px;
  margin: 26px auto 0;
}

.qa-answers__head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.qa-answers__title {
  font-size: 19px;
}

.qa-accepted-note {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  font-size: 12px;
  color: var(--ok-text);
}

.qa-answer-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.qa-answer {
  padding: 18px 20px;
  background: var(--card);
  border: 1px solid var(--line);
  border-radius: var(--r);
}

.qa-answer.is-accepted {
  border-left: 3px solid var(--olive);
  background: #FCFDF9;
}

.qa-answer__head {
  display: flex;
  align-items: center;
  gap: 10px;
}

.qa-answer__author p {
  font-size: 13.5px;
  color: var(--ink);
}

.qa-answer__date {
  font-size: 11.5px;
  color: var(--ink-3);
  margin-top: 1px;
}

.qa-accepted-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin-left: auto;
  padding: 2px 9px;
  border-radius: 999px;
  background: var(--olive-soft);
  color: var(--ok-text);
  font-size: 10.5px;
}

.qa-answer__body {
  margin-top: 12px;
  font-size: 14px;
  line-height: 1.85;
  color: var(--ink-2);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.qa-answer__foot {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-top: 14px;
}

.qa-vote {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 30px;
  padding: 0 11px;
  border-radius: 8px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
}

.qa-vote:hover {
  border-color: var(--sand-3);
}

.qa-vote.is-voted {
  background: var(--accent-soft);
  border-color: var(--accent-soft);
  color: var(--accent-d);
}

.qa-vote:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.qa-vote__count {
  font-family: var(--serif);
  font-size: 13px;
}

.qa-answer__hint {
  font-size: 12px;
  color: var(--ok-text);
}

.qa-composer {
  margin-top: 20px;
}

.qa-composer__title {
  font-size: 16px;
  margin-bottom: 12px;
}

.qa-composer__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-top: 12px;
}

.qa-composer__hint {
  font-size: 12px;
  color: var(--ink-3);
}

.qa-similar {
  max-width: 860px;
  margin: 26px auto 0;
}

.qa-similar__title {
  font-size: 16px;
  margin-bottom: 10px;
}

.qa-similar__list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: var(--card);
  border: 1px solid var(--line-soft);
  border-radius: var(--r);
  overflow: hidden;
}

.qa-similar__item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 16px;
  font-size: 13.5px;
  border-bottom: 1px solid var(--line-soft);
}

.qa-similar__item:last-child {
  border-bottom: 0;
}

.qa-similar__item:hover {
  background: var(--sand);
}

.qa-similar__text {
  color: var(--ink);
}

.qa-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  color: var(--bad-text);
}

.qa-skeleton {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.qa-answer-skeleton {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

@media (max-width: 700px) {
  .qa-thread {
    padding: 18px 16px;
  }

  .qa-thread__title {
    font-size: 22px;
  }

  .qa-answer {
    padding: 14px;
  }

  .qa-answer__foot {
    gap: 8px;
  }

  .qa-composer__foot {
    flex-direction: column;
    align-items: stretch;
  }
}
</style>
