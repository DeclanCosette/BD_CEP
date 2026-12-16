<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useSessionStore } from '@/stores/session';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { formatDateTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import { ApiError } from '@/api/client';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseTextarea from '@/components/base/BaseTextarea.vue';
import {
  castVote,
  closePoll,
  getPoll,
  revokeVote,
  updatePoll,
  type PollDetail,
  type PollOption,
  type VoteResponse,
} from '../api';

const route = useRoute();
const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const toast = useToast();

const pollId = computed(() => String(route.params.id ?? ''));
const poll = ref<PollDetail | null>(null);
const loading = ref(true);
const error = ref('');
const notFound = ref(false);
const forbidden = ref(false);

const selected = ref<string[]>([]);
const submitting = ref(false);
const revoking = ref(false);
const now = ref(Date.now());
let ticker: number | undefined;

const isOpen = computed(() => poll.value?.status === 'open');
const isClosed = computed(() => !!poll.value && poll.value.status !== 'open');
const hasVoted = computed(() => !!poll.value?.hasVoted);
const showResults = computed(() => {
  if (!poll.value) return false;
  if (poll.value.status === 'cancelled') return false;
  return poll.value.resultVisibility === 'visible'
    || poll.value.resultVisibility === 'closed'
    || poll.value.resultVisibility === 'preview'
    || isClosed.value;
});
const canVote = computed(() => !!poll.value?.permissions.canVote);
const canRevote = computed(() => !!poll.value?.permissions.canRevote);
const canManage = computed(() => !!poll.value?.permissions.canManage && can('polls.manage'));
const canClose = computed(() => !!poll.value?.permissions.canClose && can('polls.manage'));
const isAuthor = computed(() => !!poll.value && poll.value.author.id === session.user?.id);
const maxChoices = computed(() => {
  const count = poll.value?.options.length ?? 0;
  const limit = poll.value?.maxChoices;
  return limit && limit > 0 ? Math.min(limit, count) : count;
});
const selectionLocked = computed(() => {
  if (!poll.value) return true;
  if (!canVote.value) return true;
  if (hasVoted.value && !poll.value.allowRevote) return true;
  return false;
});

function countdownLabel(): string {
  if (!poll.value) return '';
  if (poll.value.status === 'draft') return '草稿尚未发布';
  if (poll.value.status === 'cancelled') return '投票已取消';
  if (isClosed.value) {
    return `已于 ${formatDateTime(poll.value.closedAt ?? poll.value.endAt)} 截止`;
  }
  const end = new Date(poll.value.endAt).getTime();
  const diff = end - now.value;
  if (diff <= 0) return '已到截止时间';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `还有 ${Math.max(1, minutes)} 分钟截止`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `还有 ${hours} 小时 ${minutes % 60} 分钟截止`;
  return `还有 ${Math.floor(hours / 24)} 天截止`;
}

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

async function load() {
  loading.value = true;
  error.value = '';
  notFound.value = false;
  forbidden.value = false;
  try {
    const payload = await getPoll(pollId.value);
    poll.value = payload.poll;
    now.value = Date.now();
    selected.value = [...(payload.poll.myOptionIds ?? [])];
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound.value = true;
    else if (e instanceof ApiError && e.status === 403) forbidden.value = true;
    else error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}

function choose(option: PollOption) {
  if (!poll.value || selectionLocked.value) return;
  if (!poll.value.multi) {
    selected.value = [option.id];
    return;
  }
  if (selected.value.includes(option.id)) {
    selected.value = selected.value.filter((id) => id !== option.id);
    return;
  }
  if (selected.value.length >= maxChoices.value) {
    toast.warn(`最多选择 ${maxChoices.value} 项`);
    return;
  }
  selected.value = [...selected.value, option.id];
}

function applyVoteResult(result: VoteResponse) {
  if (!poll.value) return;
  poll.value = {
    ...poll.value,
    hasVoted: true,
    myOptionIds: result.optionIds,
    totalVotes: result.totalVotes,
    participantCount: result.participantCount,
    resultVisibility: result.resultVisibility,
    permissions: {
      ...poll.value.permissions,
      canVote: poll.value.allowRevote,
      canRevote: poll.value.allowRevote,
      canSeeResults: true,
    },
    options: poll.value.options.map((option) => {
      const fresh = result.options.find((item) => item.optionId === option.id);
      return {
        ...option,
        selected: result.optionIds.includes(option.id),
        voteCount: fresh?.voteCount ?? option.voteCount,
        votePercent: fresh?.votePercent ?? option.votePercent,
      };
    }),
  };
}

async function submitVote() {
  if (!poll.value) return;
  if (selected.value.length === 0) {
    toast.warn('请先选择一个选项');
    return;
  }
  submitting.value = true;
  try {
    const result = await castVote(poll.value.id, selected.value);
    applyVoteResult(result);
    toast.success(result.changed ? '投票已记录' : '选择没有变化');
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    submitting.value = false;
  }
}

async function revoke() {
  if (!poll.value) return;
  revoking.value = true;
  try {
    await revokeVote(poll.value.id);
    await load();
    toast.success('已撤回投票');
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    revoking.value = false;
  }
}

/* ---------------- 管理操作 ---------------- */
const closeOpen = ref(false);
const closeReason = ref('');
const closeError = ref('');
const closing = ref(false);

function openClose() {
  closeReason.value = '';
  closeError.value = '';
  closeOpen.value = true;
}

async function submitClose() {
  if (!poll.value) return;
  const reason = closeReason.value.trim();
  if (reason.length < 2 || reason.length > 100) {
    closeError.value = '请填写 2—100 字的锁票说明';
    return;
  }
  closing.value = true;
  try {
    await closePoll(poll.value.id, reason);
    closeOpen.value = false;
    toast.success('投票已提前结束');
    await load();
  } catch (e) {
    closeError.value = errorText(e);
  } finally {
    closing.value = false;
  }
}

const editOpen = ref(false);
const editTitle = ref('');
const editDesc = ref('');
const editEndAt = ref('');
const editError = ref('');
const saving = ref(false);

function toLocalInput(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => `${n}`.padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function openEdit() {
  if (!poll.value) return;
  editTitle.value = poll.value.title;
  editDesc.value = poll.value.description ?? '';
  editEndAt.value = toLocalInput(poll.value.endAt);
  editError.value = '';
  editOpen.value = true;
}

async function submitEdit() {
  if (!poll.value) return;
  const title = editTitle.value.trim();
  if (title.length < 5 || title.length > 60) {
    editError.value = '题目需要 5—60 字';
    return;
  }
  const end = new Date(editEndAt.value).getTime();
  if (Number.isNaN(end)) {
    editError.value = '请选择有效的截止时间';
    return;
  }
  saving.value = true;
  try {
    await updatePoll(poll.value.id, {
      title,
      description: editDesc.value.trim() || null,
      endAt: new Date(end).toISOString(),
    });
    editOpen.value = false;
    toast.success('已保存修改');
    await load();
  } catch (e) {
    editError.value = errorText(e);
  } finally {
    saving.value = false;
  }
}

onMounted(() => {
  void load();
  ticker = window.setInterval(() => {
    now.value = Date.now();
  }, 30_000);
});

onBeforeUnmount(() => {
  if (ticker !== undefined) window.clearInterval(ticker);
});
</script>

<template>
  <div class="poll-detail">
    <header class="page-head">
      <div class="page-head__text">
        <p class="poll-back-row">
          <router-link to="/polls" class="poll-back">
            <BaseIcon name="arrowLeft" :size="13" />
            返回投票
          </router-link>
        </p>
        <h1 class="page-title">{{ poll?.title ?? '投票详情' }}</h1>
        <p v-if="poll" class="page-desc">
          {{ poll.author.name }}<template v-if="poll.author.dept"> · {{ poll.author.dept }}</template>
          · {{ countdownLabel() }}
        </p>
      </div>
      <div v-if="poll" class="page-head__actions">
        <BaseButton v-if="canManage" variant="ghost" @click="openEdit">
          <BaseIcon name="edit" :size="15" />
          编辑
        </BaseButton>
        <BaseButton v-if="canClose && isOpen" variant="ghost" @click="openClose">
          <BaseIcon name="lock" :size="15" />
          提前结束
        </BaseButton>
      </div>
    </header>

    <div v-if="loading" class="card poll-body">
      <BaseSkeleton width="40%" height="12px" />
      <BaseSkeleton width="80%" height="20px" />
      <BaseSkeleton width="100%" height="46px" rounded="10px" />
      <BaseSkeleton width="100%" height="46px" rounded="10px" />
      <BaseSkeleton width="100%" height="46px" rounded="10px" />
    </div>

    <div v-else-if="notFound" class="card poll-empty">
      <BaseEmpty title="投票不存在或已不可见" icon="poll">
        <BaseButton size="sm" variant="ghost" style="margin-top: 6px" @click="router.push('/polls')">
          返回投票列表
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="forbidden" class="card poll-empty">
      <BaseEmpty title="没有查看这个投票的权限" icon="lock">
        <BaseButton size="sm" variant="ghost" style="margin-top: 6px" @click="router.push('/polls')">
          返回投票列表
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="error" class="card poll-error" role="alert">
      <p>{{ error }}</p>
      <BaseButton size="sm" @click="load()">重试</BaseButton>
    </div>

    <article v-else-if="poll" class="poll-body">
      <div class="poll-status">
        <span
          class="poll-pill"
          :class="poll.status === 'open' ? 'is-open' : poll.status === 'draft' ? 'is-gold' : 'is-closed'"
        >
          {{ poll.status === 'open' ? '进行中' : poll.status === 'draft' ? '草稿' : poll.status === 'cancelled' ? '已取消' : '已结束' }}
        </span>
        <span class="poll-tag">{{ poll.multi ? '多选' : '单选' }}</span>
        <span class="poll-tag">{{ poll.anonymous ? '匿名投票' : '实名参与' }}</span>
        <span v-if="poll.allowRevote && isOpen" class="poll-tag">截止前可改票</span>
      </div>

      <p v-if="poll.description" class="poll-desc">{{ poll.description }}</p>

      <p v-if="poll.status === 'closed'" class="poll-closed-note">
        投票已结束，结果如下
      </p>
      <p v-else-if="poll.status === 'open' && !showResults" class="poll-closed-note">
        投票后可见结果
      </p>

      <div class="poll-options" role="group" aria-label="投票选项">
        <button
          v-for="option in poll.options"
          :key="option.id"
          type="button"
          class="poll-option"
          :class="{
            'is-selected': selected.includes(option.id),
            'is-disabled': selectionLocked,
            'is-result': showResults,
          }"
          :disabled="selectionLocked"
          :aria-pressed="selected.includes(option.id)"
          @click="choose(option)"
        >
          <span
            v-if="!showResults"
            class="poll-option__mark"
            :class="poll.multi ? 'is-box' : 'is-radio'"
            aria-hidden="true"
          >
            <BaseIcon v-if="selected.includes(option.id)" name="check" :size="12" :stroke-width="2.4" />
          </span>
          <span class="poll-option__main">
            <span class="poll-option__row">
              <span class="poll-option__text">{{ option.text }}</span>
              <span v-if="showResults" class="poll-option__pct">
                {{ option.votePercent != null ? `${option.votePercent}%` : '—' }}
              </span>
            </span>
            <span v-if="showResults" class="poll-option__track" aria-hidden="true">
              <span
                class="poll-option__fill"
                :style="{ width: `${Math.min(100, option.votePercent ?? 0)}%` }"
              />
            </span>
          </span>
          <span v-if="showResults" class="poll-option__count">
            {{ option.voteCount != null ? `${formatNumber(option.voteCount)} 票` : '' }}
          </span>
        </button>
      </div>

      <div class="poll-actions">
        <BaseButton
          v-if="isOpen && canVote"
          variant="primary"
          :block="true"
          :loading="submitting"
          :disabled="selectionLocked || selected.length === 0"
          @click="submitVote"
        >
          {{ hasVoted ? '更新我的选择' : '提交投票' }}
        </BaseButton>
        <BaseButton
          v-if="isOpen && canRevote && hasVoted"
          variant="ghost"
          :loading="revoking"
          @click="revoke"
        >
          撤回投票
        </BaseButton>
        <p v-if="!isOpen && poll.status !== 'draft'" class="poll-actions__note">
          投票已截止，结果仅供查看。
        </p>
        <p v-else-if="poll.status === 'draft'" class="poll-actions__note">
          草稿尚未发布，只有发起人和管理员可见。
        </p>
        <p v-else-if="!canVote && hasVoted" class="poll-actions__note">
          你已经投过票，当前不可修改。
        </p>
      </div>

      <footer class="poll-footer">
        <span v-if="poll.participantCount != null">
          <strong>{{ formatNumber(poll.participantCount) }}</strong> 人参与
        </span>
        <span v-else>结果在投票后公开</span>
        <span v-if="poll.totalVotes != null">{{ formatNumber(poll.totalVotes) }} 票</span>
        <span>截止 {{ formatDateTime(poll.endAt) }}</span>
      </footer>

      <p class="poll-note">
        <BaseIcon name="info" :size="14" />
        {{ poll.anonymous ? '本次投票匿名统计，不展示投票人。' : '结果只展示聚合票数，不展示投票人名单。' }}
      </p>

      <p v-if="isAuthor" class="poll-author-note">你是本次投票的发起人。</p>
    </article>

    <BaseModal v-model:open="closeOpen" title="提前结束投票" labelled-by="poll-close-title">
      <div class="poll-form">
        <p class="poll-form__hint">结束后不可恢复，结果会立即锁定并公开。</p>
        <BaseInput
          v-model="closeReason"
          label="锁票说明"
          placeholder="例如：年会开始前提前锁票"
          :maxlength="100"
        />
        <p v-if="closeError" class="poll-form__error">{{ closeError }}</p>
      </div>
      <template #footer>
        <div class="poll-form__foot">
          <BaseButton variant="ghost" @click="closeOpen = false">取消</BaseButton>
          <BaseButton variant="primary" :loading="closing" @click="submitClose">确认结束</BaseButton>
        </div>
      </template>
    </BaseModal>

    <BaseModal v-model:open="editOpen" title="编辑投票" labelled-by="poll-edit-title">
      <div class="poll-form">
        <BaseInput v-model="editTitle" label="题目" :maxlength="60" hint="5—60 字" />
        <BaseTextarea v-model="editDesc" label="说明" :rows="3" :maxlength="500" />
        <BaseInput v-model="editEndAt" label="截止时间" type="datetime-local" />
        <p class="poll-form__hint">已发布的投票只能修改题目、说明和延长截止时间。</p>
        <p v-if="editError" class="poll-form__error">{{ editError }}</p>
      </div>
      <template #footer>
        <div class="poll-form__foot">
          <BaseButton variant="ghost" @click="editOpen = false">取消</BaseButton>
          <BaseButton variant="primary" :loading="saving" @click="submitEdit">保存</BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.poll-back-row {
  margin-bottom: 8px;
}

.poll-back {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--ink-3);
  letter-spacing: 0.02em;
  text-transform: none;
}

.poll-back:hover {
  color: var(--accent);
}

.poll-body {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 24px;
}

.poll-status {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.poll-pill {
  display: inline-flex;
  align-items: center;
  height: 21px;
  padding: 0 9px;
  border-radius: 999px;
  font-size: 11px;
}

.poll-pill.is-open {
  background: color-mix(in srgb, var(--olive) 16%, transparent);
  color: var(--olive);
}

.poll-pill.is-closed {
  background: var(--sand);
  color: var(--ink-3);
}

.poll-pill.is-gold {
  background: color-mix(in srgb, var(--gold) 18%, transparent);
  color: var(--gold);
}

.poll-tag {
  font-size: 11px;
  color: var(--ink-3);
  border: 1px solid var(--line);
  border-radius: 999px;
  padding: 1px 8px;
}

.poll-desc {
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
  white-space: pre-wrap;
}

.poll-closed-note {
  font-size: 12px;
  color: var(--ink-3);
  padding: 8px 12px;
  border-left: 2px solid var(--gold);
  background: color-mix(in srgb, var(--gold) 8%, transparent);
  border-radius: 0 var(--r) var(--r) 0;
}

.poll-options {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.poll-option {
  position: relative;
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 46px;
  width: 100%;
  padding: 10px 14px;
  border: 1px solid var(--line);
  border-radius: 10px;
  background: var(--card);
  text-align: left;
  transition: border-color 0.16s ease, background 0.16s ease;
}

.poll-option:hover:not(:disabled) {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--sand) 40%, var(--card));
}

.poll-option.is-selected {
  border-color: var(--accent);
  background: color-mix(in srgb, var(--accent) 7%, var(--card));
}

.poll-option.is-disabled {
  cursor: default;
}

.poll-option.is-disabled:not(.is-result) {
  opacity: 0.6;
}

.poll-option__mark {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  display: grid;
  place-items: center;
  border: 1.5px solid var(--line);
  color: var(--card);
}

.poll-option__mark.is-radio {
  border-radius: 50%;
}

.poll-option__mark.is-box {
  border-radius: 5px;
}

.poll-option.is-selected .poll-option__mark {
  background: var(--accent);
  border-color: var(--accent);
}

.poll-option__main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.poll-option__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.poll-option__text {
  font-size: 13px;
  line-height: 1.5;
  color: var(--ink);
}

.poll-option__pct {
  flex: 0 0 auto;
  font-family: var(--serif);
  font-size: 13px;
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.poll-option__track {
  display: block;
  height: 6px;
  border-radius: 999px;
  background: var(--sand);
  overflow: hidden;
}

.poll-option__fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--accent);
  transition: width 0.55s ease;
}

.poll-option__count {
  flex: 0 0 auto;
  font-size: 11.5px;
  color: var(--ink-3);
  font-variant-numeric: tabular-nums;
}

.poll-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.poll-actions__note {
  font-size: 12px;
  color: var(--ink-3);
}

.poll-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding-top: 14px;
  border-top: 1px solid var(--line);
  font-size: 11.5px;
  color: var(--ink-3);
}

.poll-footer strong {
  font-family: var(--serif);
  font-size: 14px;
  color: var(--ink-2);
}

.poll-note {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-3);
}

.poll-author-note {
  font-size: 11.5px;
  color: var(--ink-3);
}

.poll-empty {
  max-width: 760px;
  margin: 0 auto;
  padding: 36px 20px;
}

.poll-error {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  border-left: 3px solid var(--gold);
}

.poll-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.poll-form__hint {
  font-size: 12px;
  line-height: 1.6;
  color: var(--ink-3);
}

.poll-form__error {
  font-size: 12px;
  color: var(--gold);
}

.poll-form__foot {
  display: flex;
  justify-content: flex-end;
  gap: 9px;
}

@media (max-width: 700px) {
  .poll-body {
    padding: 16px;
  }

  .poll-actions :deep(.btn--block) {
    width: 100%;
  }

  .poll-option {
    align-items: flex-start;
  }
}
</style>
