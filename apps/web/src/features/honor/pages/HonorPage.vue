<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseInput from '@/components/base/BaseInput.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import CandidateCard from '../components/CandidateCard.vue';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import {
  closeHonorPeriod,
  createHonorPeriod,
  getHonorPeriod,
  getHonorResults,
  listHonorPeriods,
  openHonorPeriod,
  publishHonorPeriod,
  unvoteHonorCandidate,
  voteHonorCandidate,
  type HonorCandidate,
  type HonorPeriodDetail,
  type HonorPeriodSummary,
  type HonorResults,
} from '../api';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { can } = usePermission();

const periods = ref<HonorPeriodSummary[]>([]);
const activeCode = ref<string>('');
const detail = ref<HonorPeriodDetail | null>(null);
const results = ref<HonorResults | null>(null);
const loading = ref(true);
const detailLoading = ref(false);
const error = ref<string | null>(null);
const votingId = ref('');
const canManage = computed(() => can('honor.manage'));

const mode = computed<'vote' | 'results'>(() => (results.value ? 'results' : 'vote'));

const candidates = computed<HonorCandidate[]>(() => {
  const list = detail.value?.candidates ?? [];
  return [...list].sort((a, b) => b.voteCount - a.voteCount || a.name.localeCompare(b.name));
});

const deadlineLabel = computed(() => {
  const deadline = detail.value?.period.deadline;
  if (!deadline) return '';
  const diff = new Date(deadline).getTime() - Date.now();
  if (diff <= 0) return '已截止';
  const days = Math.floor(diff / 86400_000);
  const hours = Math.floor((diff % 86400_000) / 3600_000);
  return days > 0 ? `还剩 ${days} 天 ${hours} 小时` : `还剩 ${hours} 小时`;
});

const votable = computed(
  () =>
    !!detail.value &&
    detail.value.period.status === 'open' &&
    detail.value.eligibility.eligible &&
    detail.value.permissions.canVote,
);

function errorText(e: unknown): string {
  if (e instanceof ApiError) return e.message;
  return '加载失败，请稍后重试';
}

async function loadPeriods(): Promise<void> {
  loading.value = true;
  error.value = null;
  try {
    const page = await listHonorPeriods({ status: 'all', limit: 50, includeDraft: canManage.value });
    periods.value = page.items;
    const fromQuery = typeof route.query.period === 'string' ? route.query.period : '';
    const target =
      periods.value.find((p) => p.code === fromQuery) ??
      periods.value.find((p) => p.status === 'open') ??
      periods.value.find((p) => p.status === 'published') ??
      periods.value[0];
    if (target) await selectPeriod(target.code);
  } catch (e) {
    error.value = errorText(e);
  } finally {
    loading.value = false;
  }
}

async function selectPeriod(code: string): Promise<void> {
  if (activeCode.value === code && detail.value) return;
  activeCode.value = code;
  detailLoading.value = true;
  results.value = null;
  detail.value = null;
  if (route.query.period !== code) {
    void router.replace({ query: { ...route.query, period: code } });
  }
  try {
    const [d, r] = await Promise.all([
      getHonorPeriod(code),
      getHonorResults(code).catch(() => null),
    ]);
    detail.value = d;
    results.value = r;
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    detailLoading.value = false;
  }
}

async function vote(userId: string): Promise<void> {
  if (!detail.value) return;
  const candidate = detail.value.candidates.find((c) => c.userId === userId);
  if (candidate?.votedByMe) return;
  votingId.value = userId;
  try {
    await voteHonorCandidate(detail.value.period.code, userId);
    toast.success('已投出你的一票');
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    votingId.value = '';
  }
}

async function unvote(userId: string): Promise<void> {
  if (!detail.value) return;
  votingId.value = userId;
  try {
    await unvoteHonorCandidate(detail.value.period.code, userId);
    toast.success('已撤回投票');
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    votingId.value = '';
  }
}

async function refreshDetail(): Promise<void> {
  if (!detail.value) return;
  const code = detail.value.period.code;
  const [d, r] = await Promise.all([getHonorPeriod(code), getHonorResults(code).catch(() => null)]);
  detail.value = d;
  results.value = r;
  const summary = periods.value.find((p) => p.code === code);
  if (summary) {
    summary.totalVotes = d.period.totalVotes;
    summary.myVote = d.myVote;
    summary.canVote = d.permissions.canVote;
  }
}

/* ---------------------------------------------------------------- 管理动作 */

const createOpen = ref(false);
const createBusy = ref(false);
const createForm = ref({ code: '', label: '', title: '', deadline: '' });
const actionBusy = ref('');

async function submitCreate(): Promise<void> {
  if (!createForm.value.code.trim() || !createForm.value.title.trim() || !createForm.value.deadline) {
    toast.warn('请填写编码、标题与截止时间');
    return;
  }
  createBusy.value = true;
  try {
    await createHonorPeriod({
      code: createForm.value.code.trim(),
      label: createForm.value.label.trim() || createForm.value.title.trim(),
      title: createForm.value.title.trim(),
      deadline: new Date(createForm.value.deadline).toISOString(),
    });
    toast.success('评选期已创建');
    createOpen.value = false;
    createForm.value = { code: '', label: '', title: '', deadline: '' };
    await loadPeriods();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    createBusy.value = false;
  }
}

async function openPeriod(): Promise<void> {
  if (!detail.value) return;
  actionBusy.value = 'open';
  try {
    await openHonorPeriod(detail.value.period.id);
    toast.success('评选已开始');
    await refreshDetail();
    await loadPeriods();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    actionBusy.value = '';
  }
}

async function closePeriod(): Promise<void> {
  if (!detail.value) return;
  actionBusy.value = 'close';
  try {
    await closeHonorPeriod(detail.value.period.id, '管理员提前结束');
    toast.success('投票已结束');
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    actionBusy.value = '';
  }
}

const publishOpen = ref(false);
const publishBusy = ref(false);
const publishSelection = ref<string[]>([]);

function togglePublish(id: string): void {
  publishSelection.value = publishSelection.value.includes(id)
    ? publishSelection.value.filter((x) => x !== id)
    : [...publishSelection.value, id];
}

async function submitPublish(): Promise<void> {
  if (!detail.value) return;
  if (publishSelection.value.length === 0) {
    toast.warn('请至少选择一位获奖者');
    return;
  }
  const winners = publishSelection.value.map((userId, index) => {
    const candidate = detail.value!.candidates.find((c) => c.userId === userId)!;
    return {
      userId,
      rank: index + 1,
      award: index === 0 ? '年度之星' : '荣誉提名',
      quote: candidate.reason.slice(0, 80),
      story: candidate.reason,
      tags: candidate.tags ?? [],
    };
  });
  publishBusy.value = true;
  try {
    await publishHonorPeriod(detail.value.period.id, { confirm: true, winners });
    toast.success('结果已发布');
    publishOpen.value = false;
    publishSelection.value = [];
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    publishBusy.value = false;
  }
}

watch(
  () => route.query.period,
  (value) => {
    if (typeof value === 'string' && value && value !== activeCode.value) void selectPeriod(value);
  },
);

onMounted(() => void loadPeriods());
</script>

<template>
  <div>
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">桃花岛 · 荣誉</p>
        <h1 class="page-title">荣誉榜</h1>
        <p class="page-desc">把值得被看见的人，认真地写下来。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canManage" variant="soft" @click="createOpen = true">
          <BaseIcon name="plus" :size="16" />发起评选
        </BaseButton>
      </div>
    </header>

    <div v-if="loading" class="stack">
      <BaseSkeleton height="42px" />
      <BaseSkeleton :count="4" height="120px" />
    </div>

    <BaseEmpty v-else-if="error" title="荣誉榜暂时打不开" :desc="error">
      <BaseButton variant="soft" @click="loadPeriods">重试</BaseButton>
    </BaseEmpty>

    <BaseEmpty
      v-else-if="periods.length === 0"
      title="还没有评选"
      desc="等下一次荣誉评选开启，这里会亮起来。"
    />

    <template v-else>
      <div class="honor-tabs" role="tablist" aria-label="评选期">
        <button
          v-for="period in periods"
          :key="period.id"
          type="button"
          role="tab"
          class="honor-tab"
          :class="{ 'is-active': period.code === activeCode }"
          :aria-selected="period.code === activeCode"
          @click="selectPeriod(period.code)"
        >
          {{ period.label }}
          <span v-if="period.status === 'open'" class="honor-tabs__dot" aria-hidden="true" />
        </button>
      </div>

      <div v-if="detailLoading" class="stack">
        <BaseSkeleton height="120px" />
        <BaseSkeleton :count="3" height="140px" />
      </div>

      <template v-else-if="detail">
        <!-- 结果视图 -->
        <section v-if="results && results.winners.length" class="honor-results card card--pad">
          <header class="honor-results__head">
            <p class="eyebrow">评选结果</p>
            <h2 class="honor-results__title">{{ results.title }}</h2>
            <p class="honor-results__meta">
              {{ results.participantCount }} 位同事参与 · 共 {{ results.totalVotes }} 票
            </p>
          </header>
          <ol class="honor-winners">
            <li
              v-for="winner in results.winners"
              :key="winner.userId"
              class="honor-winner"
              :class="`honor-winner--${Math.min(winner.rank, 3)}`"
            >
              <span class="honor-winner__rank">{{ winner.rank }}</span>
              <div class="honor-winner__body">
                <p class="honor-winner__name">
                  {{ winner.name }}
                  <span class="honor-winner__award">{{ winner.award }}</span>
                </p>
                <p class="honor-winner__dept">{{ winner.dept }}<span v-if="winner.title"> · {{ winner.title }}</span></p>
                <p v-if="winner.quote" class="honor-winner__quote">「{{ winner.quote }}」</p>
              </div>
              <span class="honor-winner__votes">{{ winner.voteCount }} 票</span>
            </li>
          </ol>
        </section>

        <!-- 评选进行中 -->
        <section v-else class="honor-live card card--pad">
          <div class="honor-live__head">
            <div>
              <p class="eyebrow">{{ detail.period.status === 'open' ? '投票进行中' : '等待开始' }}</p>
              <h2 class="honor-live__title">{{ detail.period.title }}</h2>
              <p v-if="detail.period.description" class="honor-live__desc">{{ detail.period.description }}</p>
            </div>
            <div class="honor-live__meta">
              <span class="honor-live__stat">
                <strong>{{ detail.period.totalVotes }}</strong> 票
              </span>
              <span class="honor-live__stat">
                <strong>{{ detail.period.candidateCount }}</strong> 位候选人
              </span>
              <span v-if="deadlineLabel" class="honor-live__deadline">{{ deadlineLabel }}</span>
            </div>
          </div>

          <p v-if="!detail.eligibility.eligible" class="honor-live__notice">
            {{ detail.eligibility.reason }}
          </p>

          <div v-if="canManage" class="honor-admin">
            <BaseButton
              v-if="detail.period.status === 'draft'"
              size="sm"
              variant="soft"
              :loading="actionBusy === 'open'"
              @click="openPeriod"
            >
              开始投票
            </BaseButton>
            <BaseButton
              v-if="detail.period.status === 'open'"
              size="sm"
              variant="ghost"
              :loading="actionBusy === 'close'"
              @click="closePeriod"
            >
              提前结束
            </BaseButton>
            <BaseButton
              v-if="detail.period.status === 'closed'"
              size="sm"
              variant="soft"
              @click="publishOpen = true"
            >
              发布结果
            </BaseButton>
          </div>

          <div v-if="candidates.length === 0" class="honor-live__empty">
            <BaseEmpty title="还没有候选人" desc="管理员添加候选人后，这里会显示名单。" />
          </div>
          <div v-else class="honor-grid">
            <CandidateCard
              v-for="candidate in candidates"
              :key="candidate.userId"
              :candidate="candidate"
              :votable="votable"
              :is-self="false"
              :voting="votingId === candidate.userId"
              @vote="vote"
              @unvote="unvote"
            />
          </div>
        </section>

        <aside v-if="detail.period.rules" class="honor-rules card card--pad">
          <p class="eyebrow">评选规则</p>
          <p class="honor-rules__text">{{ detail.period.rules }}</p>
        </aside>
      </template>
    </template>

    <!-- 发起评选 -->
    <BaseModal v-model:open="createOpen" title="发起荣誉评选" size="sm">
      <div class="form-stack">
        <label class="field">
          <span class="field__label">评选编码</span>
          <BaseInput v-model="createForm.code" placeholder="如 2026-q4-star" :maxlength="40" />
        </label>
        <label class="field">
          <span class="field__label">展示名称</span>
          <BaseInput v-model="createForm.label" placeholder="如 2026 年第四季度" :maxlength="40" />
        </label>
        <label class="field">
          <span class="field__label">标题</span>
          <BaseInput v-model="createForm.title" placeholder="如 季度之星评选" :maxlength="60" />
        </label>
        <label class="field">
          <span class="field__label">截止时间</span>
          <BaseInput v-model="createForm.deadline" type="datetime-local" />
        </label>
      </div>
      <template #footer>
        <BaseButton variant="ghost" @click="createOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="createBusy" @click="submitCreate">创建</BaseButton>
      </template>
    </BaseModal>

    <!-- 发布结果 -->
    <BaseModal v-model:open="publishOpen" title="发布评选结果" size="md">
      <p class="muted">按票数顺序选择获奖者，排名按勾选顺序生成。</p>
      <ul class="publish-list">
        <li v-for="candidate in candidates" :key="candidate.userId" class="publish-list__row">
          <label class="publish-list__label">
            <input
              type="checkbox"
              :checked="publishSelection.includes(candidate.userId)"
              @change="togglePublish(candidate.userId)"
            />
            <span class="publish-list__name">{{ candidate.name }}</span>
            <span class="publish-list__meta">{{ candidate.dept }} · {{ candidate.voteCount }} 票</span>
          </label>
        </li>
      </ul>
      <template #footer>
        <BaseButton variant="ghost" @click="publishOpen = false">取消</BaseButton>
        <BaseButton variant="primary" :loading="publishBusy" @click="submitPublish">确认发布</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.honor-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 18px;
}

.honor-tab {
  padding: 7px 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
  cursor: pointer;
  transition: border-color 0.16s ease, color 0.16s ease, background 0.16s ease;
}

.honor-tab:hover {
  border-color: var(--accent);
  color: var(--accent);
}

.honor-tab.is-active {
  border-color: var(--accent);
  background: var(--accent-soft);
  color: var(--accent-d);
}

.honor-tabs__dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  margin-left: 6px;
  border-radius: 50%;
  background: var(--olive);
  vertical-align: middle;
}

.honor-results {
  margin-bottom: 18px;
}

.honor-results__head {
  margin-bottom: 18px;
}

.honor-results__title {
  margin-top: 4px;
  font-family: var(--serif);
  font-size: 26px;
  color: var(--ink);
}

.honor-results__meta {
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.honor-winners {
  display: flex;
  flex-direction: column;
  gap: 10px;
  list-style: none;
}

.honor-winner {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--sand);
}

.honor-winner--1 {
  border-color: var(--gold);
  background: color-mix(in srgb, var(--gold) 10%, var(--card));
}

.honor-winner__rank {
  flex: 0 0 auto;
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  font-family: var(--serif);
  font-size: 16px;
  color: var(--card);
  background: var(--ink-3);
}

.honor-winner--1 .honor-winner__rank {
  background: var(--gold);
}

.honor-winner--2 .honor-winner__rank {
  background: var(--ink-3);
}

.honor-winner--3 .honor-winner__rank {
  background: var(--accent);
}

.honor-winner__body {
  flex: 1;
  min-width: 0;
}

.honor-winner__name {
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

.honor-winner__award {
  margin-left: 8px;
  padding: 1px 8px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 500;
  color: var(--gold);
  border: 1px solid var(--gold);
}

.honor-winner__dept {
  margin-top: 2px;
  font-size: 12px;
  color: var(--ink-3);
}

.honor-winner__quote {
  margin-top: 6px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.honor-winner__votes {
  flex: 0 0 auto;
  font-family: var(--serif);
  font-size: 15px;
  color: var(--accent);
}

.honor-live {
  margin-bottom: 18px;
}

.honor-live__head {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 18px;
}

.honor-live__title {
  margin-top: 4px;
  font-family: var(--serif);
  font-size: 24px;
  color: var(--ink);
}

.honor-live__desc {
  margin-top: 6px;
  max-width: 620px;
  font-size: 13px;
  line-height: 1.7;
  color: var(--ink-2);
}

.honor-live__meta {
  display: flex;
  align-items: baseline;
  gap: 16px;
  flex-wrap: wrap;
  font-size: 12.5px;
  color: var(--ink-3);
}

.honor-live__stat strong {
  font-family: var(--serif);
  font-size: 20px;
  color: var(--accent);
}

.honor-live__deadline {
  padding: 2px 10px;
  border-radius: 999px;
  background: var(--sand);
  border: 1px solid var(--line);
}

.honor-live__notice {
  margin-bottom: 14px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--sand);
  font-size: 12.5px;
  color: var(--ink-2);
}

.honor-admin {
  display: flex;
  gap: 8px;
  margin-bottom: 16px;
}

.honor-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 14px;
}

.honor-rules__text {
  margin-top: 8px;
  font-size: 13px;
  line-height: 1.8;
  color: var(--ink-2);
  white-space: pre-line;
}

.form-stack {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.publish-list {
  margin-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  list-style: none;
}

.publish-list__label {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
}

.publish-list__name {
  font-size: 13px;
  color: var(--ink);
}

.publish-list__meta {
  margin-left: auto;
  font-size: 11.5px;
  color: var(--ink-3);
}

@media (max-width: 700px) {
  .honor-live__head {
    flex-direction: column;
  }
}
</style>
