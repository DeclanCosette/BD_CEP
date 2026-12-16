<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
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
  createPoll,
  listPolls,
  type PollListResponse,
  type PollSummary,
} from '../api';

type TabKey = 'open' | 'closed' | 'mine';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'open', label: '进行中' },
  { key: 'closed', label: '已结束' },
  { key: 'mine', label: '我的投票' },
];

const route = useRoute();
const router = useRouter();
const { can } = usePermission();
const toast = useToast();

function initialTab(): TabKey {
  if (route.query.mine === '1') return 'mine';
  return route.query.status === 'closed' ? 'closed' : 'open';
}

const tab = ref<TabKey>(initialTab());
const now = ref(Date.now());
let ticker: number | undefined;

function fetchPage(cursor?: string): Promise<PollListResponse> {
  if (tab.value === 'mine') {
    return listPolls({ mine: true, status: 'all', cursor, limit: 20 });
  }
  return listPolls({ status: tab.value, cursor, limit: 20 });
}

const list = useInfiniteList<PollSummary>(fetchPage, { immediate: false });

function syncQuery() {
  const query = { ...route.query };
  if (tab.value === 'mine') {
    query.mine = '1';
    delete query.status;
  } else {
    delete query.mine;
    if (tab.value === 'open') delete query.status;
    else query.status = tab.value;
  }
  void router.replace({ query });
}

function changeTab(next: TabKey) {
  if (tab.value === next) return;
  tab.value = next;
}

watch(
  tab,
  () => {
    syncQuery();
    void list.reload();
  },
  { immediate: false },
);

function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : '加载失败，请稍后重试';
}

const forbidden = computed(
  () => list.error.value instanceof ApiError && list.error.value.status === 403,
);

const emptyTitle = computed(() => {
  if (tab.value === 'mine') return '你还没有发起过投票';
  if (tab.value === 'closed') return '还没有已结束的投票';
  return '还没有投票，发起第一个吧';
});

function statusLabel(poll: PollSummary): string {
  if (poll.status === 'draft') return '草稿';
  if (poll.status === 'cancelled') return '已取消';
  if (poll.status === 'closed') return '已结束';
  return countdown(poll.endAt);
}

function statusTone(poll: PollSummary): string {
  if (poll.status === 'open') return 'is-open';
  if (poll.status === 'draft') return 'is-gold';
  return 'is-closed';
}

function countdown(endAt: string): string {
  const end = new Date(endAt).getTime();
  if (Number.isNaN(end)) return '进行中';
  const diff = end - now.value;
  if (diff <= 0) return '已结束';
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 60) return `${Math.max(1, minutes)} 分钟后截止`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} 小时后截止`;
  const days = Math.floor(hours / 24);
  return days <= 3 ? `${days} 天 ${hours % 24} 小时后截止` : `${days} 天后截止`;
}

function cardFoot(poll: PollSummary): string {
  const kind = poll.multi ? '多选' : '单选';
  if (poll.resultVisibility === 'hidden' && poll.participantCount === null) {
    return `${poll.optionCount} 个选项 · ${kind}`;
  }
  const people = poll.participantCount ?? 0;
  return `${formatNumber(people)} 人参与 · ${kind}`;
}

function openDetail(poll: PollSummary) {
  void router.push(`/polls/${poll.id}`);
}

/* ---------------- 发起投票 ---------------- */
const createOpen = ref(false);
const formTitle = ref('');
const formDesc = ref('');
const formOptions = ref<string[]>(['', '', '']);
const formMulti = ref(false);
const formAllowRevote = ref(true);
const formEndAt = ref('');
const formError = ref('');
const creating = ref(false);

function pad(n: number): string {
  return `${n}`.padStart(2, '0');
}

function defaultEndAt(): string {
  const date = new Date(Date.now() + 3 * 86_400_000);
  date.setHours(20, 0, 0, 0);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function openCreate() {
  formTitle.value = '';
  formDesc.value = '';
  formOptions.value = ['', '', ''];
  formMulti.value = false;
  formAllowRevote.value = true;
  formEndAt.value = defaultEndAt();
  formError.value = '';
  createOpen.value = true;
}

function addOption() {
  if (formOptions.value.length < 6) formOptions.value.push('');
}

function removeOption(index: number) {
  if (formOptions.value.length > 2) formOptions.value.splice(index, 1);
}

async function submitCreate() {
  formError.value = '';
  const title = formTitle.value.trim();
  if (title.length < 5 || title.length > 60) {
    formError.value = '题目需要 5—60 字';
    return;
  }
  const options = formOptions.value.map((item) => item.trim());
  if (options.some((item) => !item)) {
    formError.value = '选项不能留空';
    return;
  }
  if (options.length < 2) {
    formError.value = '至少需要 2 个选项';
    return;
  }
  if (new Set(options).size !== options.length) {
    formError.value = '选项不能重复';
    return;
  }
  const end = new Date(formEndAt.value).getTime();
  if (Number.isNaN(end) || end <= Date.now() + 10 * 60_000) {
    formError.value = '截止时间至少晚于现在 10 分钟';
    return;
  }

  creating.value = true;
  try {
    const created = await createPoll({
      title,
      description: formDesc.value.trim() || undefined,
      options,
      multi: formMulti.value,
      allowRevote: formAllowRevote.value,
      endAt: new Date(end).toISOString(),
      publish: true,
    });
    createOpen.value = false;
    toast.success('投票已发起');
    if (created.status === 'open') void router.push(`/polls/${created.id}`);
    else void list.reload();
  } catch (error) {
    formError.value = errorText(error);
  } finally {
    creating.value = false;
  }
}

onMounted(() => {
  void list.reload();
  ticker = window.setInterval(() => {
    now.value = Date.now();
  }, 30_000);
});

onBeforeUnmount(() => {
  if (ticker !== undefined) window.clearInterval(ticker);
});
</script>

<template>
  <div class="polls-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">投票 · 小事也值得投一票</p>
        <h1 class="page-title">投票</h1>
        <p class="page-desc">
          发起投票请走「发起投票」，结果默认公开；投票前不展示票数，投完才能看到大家的想法。
        </p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="can('polls.manage')" variant="primary" @click="openCreate">
          <BaseIcon name="plus" :size="16" />
          发起投票
        </BaseButton>
      </div>
    </header>

    <div class="poll-chips" role="tablist" aria-label="投票筛选">
      <button
        v-for="item in TABS"
        :key="item.key"
        type="button"
        role="tab"
        class="poll-chip"
        :class="{ 'is-active': tab === item.key }"
        :aria-selected="tab === item.key"
        @click="changeTab(item.key)"
      >
        {{ item.label }}
      </button>
    </div>

    <div v-if="forbidden" class="card poll-empty">
      <BaseEmpty title="没有访问投票的权限" icon="lock">
        <BaseButton size="sm" variant="ghost" style="margin-top: 6px" @click="router.push('/')">
          回到首页
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else-if="list.error.value" class="card poll-error" role="alert">
      <p>{{ errorText(list.error.value) }}</p>
      <BaseButton size="sm" @click="list.reload()">重试</BaseButton>
    </div>

    <div v-else-if="list.loading.value" class="poll-grid">
      <div v-for="i in 2" :key="i" class="card poll-card poll-card--skeleton">
        <BaseSkeleton width="40%" height="12px" rounded="999px" />
        <BaseSkeleton width="78%" height="17px" />
        <BaseSkeleton width="60%" height="12px" />
        <BaseSkeleton width="100%" height="42px" rounded="10px" />
        <BaseSkeleton width="100%" height="42px" rounded="10px" />
      </div>
    </div>

    <div v-else-if="list.items.value.length === 0" class="card poll-empty">
      <BaseEmpty :title="emptyTitle" icon="poll">
        <BaseButton
          v-if="can('polls.manage')"
          size="sm"
          variant="primary"
          style="margin-top: 6px"
          @click="openCreate"
        >
          发起投票
        </BaseButton>
        <BaseButton
          v-else-if="tab !== 'open'"
          size="sm"
          variant="ghost"
          style="margin-top: 6px"
          @click="changeTab('open')"
        >
          看看进行中的投票
        </BaseButton>
      </BaseEmpty>
    </div>

    <div v-else class="poll-grid">
      <article
        v-for="poll in list.items.value"
        :key="poll.id"
        class="card poll-card"
        :class="{ 'is-closed': poll.status !== 'open' }"
      >
        <div class="poll-card__head">
          <span class="poll-pill" :class="statusTone(poll)">{{ statusLabel(poll) }}</span>
          <span v-if="poll.multi" class="poll-tag">多选</span>
          <span v-if="poll.anonymous" class="poll-tag">匿名</span>
        </div>

        <h2 class="poll-card__title">
          <router-link :to="`/polls/${poll.id}`">{{ poll.title }}</router-link>
        </h2>

        <div class="poll-card__meta">
          <span class="poll-meta">
            <BaseIcon name="calendar" :size="13" />
            {{ formatDateTime(poll.endAt) }}
          </span>
          <span class="poll-meta">
            <BaseIcon name="user" :size="13" />
            {{ poll.author.name }}<template v-if="poll.author.dept"> · {{ poll.author.dept }}</template>
          </span>
        </div>

        <div class="poll-card__foot">
          <span class="poll-foot-text">{{ cardFoot(poll) }}</span>
          <span class="poll-card__actions">
            <router-link class="poll-cta" :to="`/polls/${poll.id}`">
              {{ poll.status === 'open' ? (poll.hasVoted ? '查看' : '去投票') : '查看结果' }}
              <BaseIcon name="arrowRight" :size="14" />
            </router-link>
          </span>
        </div>
      </article>

      <div v-if="list.hasMore.value" class="poll-more">
        <BaseButton variant="ghost" :loading="list.loadingMore.value" @click="list.loadMore()">
          加载更多
        </BaseButton>
      </div>
    </div>

    <BaseModal v-model:open="createOpen" title="发起投票" labelled-by="poll-create-title">
      <div class="poll-form">
        <BaseInput
          v-model="formTitle"
          label="题目"
          placeholder="例如：明年团建去哪儿？"
          :maxlength="60"
          hint="5—60 字，尽量说清楚要投什么。"
        />
        <BaseTextarea
          v-model="formDesc"
          label="说明（可选）"
          placeholder="写清楚规则、用途和截止后的安排。"
          :rows="3"
          :maxlength="500"
        />
        <div class="poll-form__options">
          <span class="field__label">选项</span>
          <div v-for="(_, index) in formOptions" :key="index" class="poll-form__option">
            <BaseInput
              v-model="formOptions[index]"
              :placeholder="`选项 ${index + 1}`"
              :maxlength="50"
            />
            <BaseButton
              v-if="formOptions.length > 2"
              size="sm"
              variant="ghost"
              aria-label="删除选项"
              @click="removeOption(index)"
            >
              <BaseIcon name="close" :size="14" />
            </BaseButton>
          </div>
          <BaseButton v-if="formOptions.length < 6" size="sm" variant="ghost" @click="addOption">
            <BaseIcon name="plus" :size="14" />
            添加选项
          </BaseButton>
        </div>
        <BaseInput v-model="formEndAt" label="截止时间" type="datetime-local" />
        <label class="poll-check">
          <input v-model="formMulti" type="checkbox" />
          <span>允许多选（发布后不可修改）</span>
        </label>
        <label class="poll-check">
          <input v-model="formAllowRevote" type="checkbox" />
          <span>截止前可以改票</span>
        </label>
        <p v-if="formError" class="poll-form__error">{{ formError }}</p>
      </div>
      <template #footer>
        <div class="poll-form__foot">
          <BaseButton variant="ghost" @click="createOpen = false">取消</BaseButton>
          <BaseButton variant="primary" :loading="creating" @click="submitCreate">
            发布投票
          </BaseButton>
        </div>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.poll-chips {
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
  overflow-x: auto;
  padding-bottom: 2px;
}

.poll-chip {
  height: 30px;
  padding: 0 14px;
  border-radius: 999px;
  border: 1px solid var(--line);
  background: var(--card);
  color: var(--ink-2);
  font-size: 12.5px;
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease, border-color 0.16s ease;
}

.poll-chip:hover {
  border-color: var(--accent);
  color: var(--ink);
}

.poll-chip.is-active {
  background: var(--ink);
  border-color: var(--ink);
  color: var(--card);
}

.poll-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.poll-card {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 20px;
  transition: border-color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}

.poll-card:hover {
  border-color: var(--accent);
  box-shadow: var(--sh-2);
  transform: translateY(-2px);
}

.poll-card--skeleton {
  pointer-events: none;
}

.poll-card.is-closed {
  opacity: 0.94;
}

.poll-card__head {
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
  letter-spacing: 0.02em;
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

.poll-card__title {
  font-size: 15px;
  font-weight: 500;
  line-height: 1.5;
  color: var(--ink);
}

.poll-card__title a {
  color: inherit;
}

.poll-card__title a:hover {
  color: var(--accent);
}

.poll-card__meta {
  display: flex;
  flex-direction: column;
  gap: 5px;
  font-size: 12px;
  color: var(--ink-3);
}

.poll-meta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.poll-card__foot {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-top: 2px;
  padding-top: 12px;
  border-top: 1px solid var(--line);
}

.poll-foot-text {
  font-size: 11.5px;
  color: var(--ink-3);
}

.poll-cta {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 32px;
  padding: 0 14px;
  border-radius: 10px;
  background: var(--accent);
  color: var(--card);
  font-size: 12.5px;
  font-weight: 500;
  transition: background 0.16s ease;
}

.poll-cta:hover {
  background: var(--ink);
}

.poll-empty {
  padding: 34px 20px;
}

.poll-error {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 18px 20px;
  border-left: 3px solid var(--gold);
  color: var(--ink);
}

.poll-more {
  grid-column: 1 / -1;
  display: flex;
  justify-content: center;
  padding: 12px 0;
}

.poll-form {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.poll-form__options {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.poll-form__option {
  display: flex;
  align-items: center;
  gap: 8px;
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

.poll-check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: var(--ink-2);
}

.poll-check input {
  accent-color: var(--accent);
  width: 15px;
  height: 15px;
}

@media (max-width: 700px) {
  .poll-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .poll-card {
    padding: 16px;
  }

  .poll-cta {
    height: 40px;
    padding: 0 16px;
  }
}
</style>
