<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseModal from '@/components/base/BaseModal.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import AddCandidateModal from '../components/AddCandidateModal.vue';
import CandidateCard from '../components/CandidateCard.vue';
import HonorTabs from '../components/HonorTabs.vue';
import PeriodCreateModal from '../components/PeriodCreateModal.vue';
import PublishResultModal from '../components/PublishResultModal.vue';
import RankingPanel from '../components/RankingPanel.vue';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import {
  closeHonorPeriod,
  getHonorPeriod,
  getHonorResults,
  listHonorPeriods,
  openHonorPeriod,
  unvoteHonorCandidate,
  voteHonorCandidate,
  withdrawHonorCandidate,
  type HonorCandidate,
  type HonorPeriodCreated,
  type HonorPeriodDetail,
  type HonorPeriodSummary,
  type HonorResults,
} from '../api';
import { honorErrorText } from '../errors';
import { formatCountdown, formatDeadlineShort } from '../utils';

const ACTIVE_RANKING = 'active_ranking';

const route = useRoute();
const router = useRouter();
const toast = useToast();
const { can } = usePermission();

const initialPeriod = typeof route.query.period === 'string' ? route.query.period : '';
const periods = ref<HonorPeriodSummary[]>([]);
const activeCode = ref<string>(
  initialPeriod === ACTIVE_RANKING ? ACTIVE_RANKING : initialPeriod,
);
const detail = ref<HonorPeriodDetail | null>(null);
const results = ref<HonorResults | null>(null);
const periodsLoading = ref(true);
const periodsFailed = ref(false);
const detailLoading = ref(false);
const periodError = ref<string | null>(null);
const votingId = ref('');
const canManage = computed(() => can('honor.manage'));
const isActiveRanking = computed(() => activeCode.value === ACTIVE_RANKING);

const candidates = computed<HonorCandidate[]>(() => {
  const list = detail.value?.candidates ?? [];
  return [...list].sort((a, b) => b.voteCount - a.voteCount || a.name.localeCompare(b.name));
});

const deadlineLabel = computed(() => formatCountdown(detail.value?.period.deadline ?? null));

const heroEyebrow = computed(() => {
  const period = detail.value?.period;
  if (!period) return '';
  if (period.status === 'published') return period.label;
  const dateText = formatDeadlineShort(period.deadline);
  if (!dateText) return period.label;
  if (period.status === 'open') {
    return `${period.label} · ${dateText}${deadlineLabel.value ? ` · ${deadlineLabel.value}` : ''}`;
  }
  if (period.status === 'closed') return `${period.label} · ${dateText} · 已截止`;
  return `${period.label} · ${dateText}`;
});

const heroTitle = computed(() => detail.value?.period.title ?? '');

const heroDesc = computed(() => {
  const period = detail.value?.period;
  if (!period) return '';
  if (period.status === 'published') {
    const count = results.value?.winners.length ?? 0;
    const annual = period.code.includes('annual') || period.title.includes('年度');
    if (count > 0) {
      return annual
        ? `${count} 位同事，在一年里把某件事做到了别人做不到的程度。`
        : `${count} 位同事，在一个季度里，让某件事变得不一样。`;
    }
    return '结果已公布，感谢每一位参与投票的同事。';
  }
  if (period.status === 'closed') return '投票已结束，结果待公布。';
  if (period.status === 'draft') return '评选期筹备中，候选人就位后即可开启投票。';
  return period.description?.trim() || '由同事提名、部门推荐产生候选人，全员投票。每人一票，可改。';
});

const eligibilityNotice = computed(() => {
  if (!detail.value || detail.value.eligibility.eligible) return '';
  switch (detail.value.eligibility.reason) {
    case 'self_candidate':
      return '候选人不参与投票，把选择留给同事。';
    case 'period_closed':
      return detail.value.period.status === 'draft' ? '投票尚未开始。' : '投票已结束，结果待公布。';
    case 'not_employed':
      return '当前账号无投票资格。';
    default:
      return '当前暂不可投票。';
  }
});

const votable = computed(
  () =>
    !!detail.value &&
    detail.value.period.status === 'open' &&
    detail.value.eligibility.eligible &&
    detail.value.permissions.canVote,
);

const tabItems = computed<Array<{ code: string; label: string; status?: string }>>(() => {
  const items = periods.value.map((period) => ({
    code: period.code,
    label: period.label,
    status: period.status as string,
  }));
  const current = activeCode.value;
  if (current && current !== ACTIVE_RANKING && !items.some((item) => item.code === current)) {
    items.push({
      code: current,
      label: detail.value?.period.label ?? current,
      status: detail.value?.period.status ?? 'closed',
    });
  }
  return items;
});

function errorText(e: unknown): string {
  return honorErrorText(e, '加载失败，请稍后重试');
}

function readRoutePeriod(): string {
  return typeof route.query.period === 'string' ? route.query.period : '';
}

function writePeriodQuery(code: string): void {
  if (route.query.period === code) return;
  void router.replace({ query: { ...route.query, period: code } });
}

async function fetchPeriods(): Promise<void> {
  const page = await listHonorPeriods({
    status: 'all',
    limit: 50,
    includeDraft: canManage.value,
  });
  periods.value = page.items;
  periodsFailed.value = false;
}

function selectActiveRanking(): void {
  activeCode.value = ACTIVE_RANKING;
  detail.value = null;
  results.value = null;
  periodError.value = null;
  detailLoading.value = false;
  writePeriodQuery(ACTIVE_RANKING);
}

async function selectPeriod(code: string, force = false): Promise<void> {
  if (code === ACTIVE_RANKING) {
    selectActiveRanking();
    return;
  }
  if (!force && activeCode.value === code && detail.value) return;

  activeCode.value = code;
  periodError.value = null;
  detailLoading.value = true;
  results.value = null;
  detail.value = null;
  writePeriodQuery(code);

  try {
    const [d, r] = await Promise.all([
      getHonorPeriod(code),
      getHonorResults(code).catch(() => null),
    ]);
    if (activeCode.value !== code) return;
    detail.value = d;
    results.value = r;
  } catch (e) {
    if (activeCode.value !== code) return;
    periodError.value = errorText(e);
  } finally {
    if (activeCode.value === code) detailLoading.value = false;
  }
}

async function applySelection(requested: string): Promise<void> {
  if (requested === ACTIVE_RANKING) {
    selectActiveRanking();
    return;
  }
  if (requested && periods.value.some((period) => period.code === requested)) {
    await selectPeriod(requested);
    return;
  }
  const fallback =
    periods.value.find((period) => period.status === 'open') ??
    periods.value.find((period) => period.status === 'published');
  if (fallback) {
    await selectPeriod(fallback.code);
    return;
  }
  selectActiveRanking();
}

async function loadPeriods(): Promise<void> {
  periodsLoading.value = true;
  periodsFailed.value = false;
  periodError.value = null;

  try {
    await fetchPeriods();
    periodsLoading.value = false;
    await applySelection(readRoutePeriod());
  } catch (e) {
    periodsLoading.value = false;
    periodsFailed.value = true;
    const requested = readRoutePeriod();

    if (requested === ACTIVE_RANKING) {
      selectActiveRanking();
      return;
    }

    if (requested) {
      activeCode.value = requested;
      detail.value = null;
      results.value = null;
      periodError.value = errorText(e);
      return;
    }

    selectActiveRanking();
    toast.warn('评选期暂时不可用，已展示活跃排行');
  }
}

function retryPeriodBlock(): void {
  if (periodsFailed.value) {
    void loadPeriods();
    return;
  }
  if (activeCode.value && activeCode.value !== ACTIVE_RANKING) {
    void selectPeriod(activeCode.value, true);
  }
}

function onTabSelect(code: string): void {
  if (code === ACTIVE_RANKING) {
    selectActiveRanking();
    return;
  }
  void selectPeriod(code);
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
  if (activeCode.value !== code) return;
  detail.value = d;
  results.value = r;
  const summary = periods.value.find((p) => p.code === code);
  if (summary) {
    summary.status = d.period.status;
    summary.candidateCount = d.period.candidateCount;
    summary.totalVotes = d.period.totalVotes;
    summary.myVote = d.myVote;
    summary.canVote = d.permissions.canVote;
    summary.resultsPublished = d.period.status === 'published';
    summary.publishedAt = d.period.publishedAt;
  }
}

/* ---------------------------------------------------------------- 管理动作 */

const createOpen = ref(false);
const addCandidateOpen = ref(false);
const publishOpen = ref(false);
const actionBusy = ref('');

async function onPeriodCreated(created: HonorPeriodCreated): Promise<void> {
  toast.success('评选期已创建');
  try {
    await fetchPeriods();
    await selectPeriod(created.code);
  } catch (e) {
    toast.error(errorText(e));
  }
}

async function onCandidateAdded(): Promise<void> {
  toast.success('候选人已添加');
  try {
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  }
}

async function onPublished(): Promise<void> {
  toast.success('结果已发布');
  try {
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  }
}

async function openPeriod(): Promise<void> {
  if (!detail.value) return;
  if (candidates.value.length < 2) {
    toast.warn('至少 2 名候选人可开始投票');
    return;
  }
  actionBusy.value = 'open';
  try {
    await openHonorPeriod(detail.value.period.id);
    toast.success('评选已开始');
    await refreshDetail();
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

const removeOpen = ref(false);
const removeTarget = ref<HonorCandidate | null>(null);
const removeBusy = ref(false);

function askRemove(userId: string): void {
  const candidate = detail.value?.candidates.find((c) => c.userId === userId);
  if (!candidate) return;
  removeTarget.value = candidate;
  removeOpen.value = true;
}

async function confirmRemove(): Promise<void> {
  if (!detail.value || !removeTarget.value) return;
  removeBusy.value = true;
  try {
    await withdrawHonorCandidate(detail.value.period.id, removeTarget.value.userId);
    toast.success(`已移除 ${removeTarget.value.name}`);
    removeOpen.value = false;
    removeTarget.value = null;
    await refreshDetail();
  } catch (e) {
    toast.error(errorText(e));
  } finally {
    removeBusy.value = false;
  }
}

watch(
  () => route.query.period,
  (value) => {
    const code = typeof value === 'string' ? value : '';
    if (!code) {
      if (periodsLoading.value) return;
      if (periodsFailed.value) {
        selectActiveRanking();
        return;
      }
      void applySelection('');
      return;
    }
    if (code === activeCode.value) return;
    if (code === ACTIVE_RANKING) {
      selectActiveRanking();
      return;
    }
    if (periodsLoading.value) {
      activeCode.value = code;
      return;
    }
    if (!periodsFailed.value && periods.value.length > 0 && !periods.value.some((p) => p.code === code)) {
      void applySelection(code);
      return;
    }
    void selectPeriod(code);
  },
);

onMounted(() => void loadPeriods());
</script>

<template>
  <div>
    <header class="page-head">
      <div class="page-head__text">
        <h1 class="page-title">荣誉榜</h1>
        <p class="page-desc">季度之星、年度优秀员工、活跃度排行。被看见，是最便宜的激励。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton v-if="canManage" variant="soft" @click="createOpen = true">
          <BaseIcon name="plus" :size="16" />发起评选
        </BaseButton>
      </div>
    </header>

    <HonorTabs
      :items="tabItems"
      :active-code="activeCode"
      :loading="periodsLoading && periods.length === 0"
      @select="onTabSelect"
    />

    <RankingPanel v-if="isActiveRanking" />

    <BaseEmpty v-else-if="periodError" title="荣誉榜暂时打不开" :desc="periodError">
      <BaseButton variant="soft" @click="retryPeriodBlock">重试</BaseButton>
    </BaseEmpty>

    <div v-else-if="periodsLoading || detailLoading" class="stack">
      <div class="honor-hero honor-hero--skeleton" aria-hidden="true" />
      <BaseSkeleton :count="3" height="140px" />
    </div>

    <template v-else-if="detail">
      <section class="honor-hero" :aria-label="heroTitle">
        <div class="honor-hero__text">
          <p class="honor-hero__eyebrow">{{ heroEyebrow }}</p>
          <h1 class="honor-hero__title">{{ heroTitle }}</h1>
          <p class="honor-hero__desc">{{ heroDesc }}</p>
        </div>
        <div class="honor-hero__trophy" aria-hidden="true">
          <BaseIcon name="trophy" :size="32" />
        </div>
      </section>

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
              <p v-if="winner.story" class="honor-winner__story">{{ winner.story }}</p>
              <div v-if="winner.tags?.length" class="honor-winner__tags">
                <BaseChip v-for="tag in winner.tags" :key="tag" tone="gold">{{ tag }}</BaseChip>
              </div>
            </div>
            <span class="honor-winner__votes">{{ winner.voteCount }} 票</span>
          </li>
        </ol>
      </section>

      <!-- 评选进行中 -->
      <section v-else class="honor-live card card--pad">
        <div class="honor-live__head">
          <div class="honor-live__meta">
            <span class="honor-live__stat">
              <strong>{{ detail.period.totalVotes }}</strong> 票
            </span>
            <span class="honor-live__stat">
              <strong>{{ detail.period.candidateCount }}</strong> 位候选人
            </span>
            <span v-if="deadlineLabel" class="honor-live__deadline">{{ deadlineLabel }}</span>
          </div>
          <div class="honor-live__admin">
            <div v-if="canManage" class="honor-admin">
              <template v-if="detail.period.status === 'draft'">
                <BaseButton size="sm" variant="soft" @click="addCandidateOpen = true">
                  <BaseIcon name="plus" :size="15" />添加候选人
                </BaseButton>
                <BaseButton
                  size="sm"
                  variant="primary"
                  :loading="actionBusy === 'open'"
                  :disabled="candidates.length < 2"
                  @click="openPeriod"
                >
                  开始投票
                </BaseButton>
              </template>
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
            <p
              v-if="canManage && detail.period.status === 'draft' && candidates.length < 2"
              class="honor-admin__hint"
            >
              至少 2 名候选人可开始投票（当前 {{ candidates.length }} 名）。
            </p>
          </div>
        </div>

        <p v-if="!detail.eligibility.eligible" class="honor-live__notice">
          {{ eligibilityNotice }}
        </p>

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
            :period-status="detail.period.status"
            :manageable="canManage && detail.period.status === 'draft'"
            @vote="vote"
            @unvote="unvote"
            @remove="askRemove"
          />
        </div>
      </section>

      <aside v-if="detail.period.rules" class="honor-rules card card--pad">
        <p class="eyebrow">评选规则</p>
        <p class="honor-rules__text">{{ detail.period.rules }}</p>
      </aside>

      <p class="honor-footer">投票只作参考，不作考核；积分仅用于内部激励</p>
    </template>

    <!-- 发起评选 -->
    <PeriodCreateModal
      v-model:open="createOpen"
      :existing-codes="periods.map((p) => p.code)"
      @created="onPeriodCreated"
    />

    <!-- 添加候选人 -->
    <AddCandidateModal
      v-if="detail"
      v-model:open="addCandidateOpen"
      :period-id="detail.period.id"
      :existing-user-ids="candidates.map((c) => c.userId)"
      @added="onCandidateAdded"
    />

    <!-- 发布结果 -->
    <PublishResultModal
      v-if="detail"
      v-model:open="publishOpen"
      :period-id="detail.period.id"
      :candidates="candidates"
      @published="onPublished"
    />

    <!-- 移除候选人确认 -->
    <BaseModal v-model:open="removeOpen" title="移除候选人" size="sm">
      <p v-if="removeTarget" class="remove-text">
        确定将 {{ removeTarget.name }} 从本期候选人名单中移除吗？移除后该候选人不再展示，相关票数不再计入。
      </p>
      <template #footer>
        <BaseButton variant="ghost" :disabled="removeBusy" @click="removeOpen = false">取消</BaseButton>
        <BaseButton variant="danger" :loading="removeBusy" @click="confirmRemove">确认移除</BaseButton>
      </template>
    </BaseModal>
  </div>
</template>

<style scoped>
.honor-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  padding: 28px 32px;
  margin-bottom: 18px;
  border-radius: var(--r-lg);
  background: linear-gradient(120deg, #2E2822, #4A3A2A 60%, #5B4632);
  position: relative;
  overflow: hidden;
}

.honor-hero::after {
  content: '';
  position: absolute;
  right: -40px;
  top: -60px;
  width: 220px;
  height: 220px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(246, 196, 69, 0.22), transparent 70%);
  pointer-events: none;
}

.honor-hero--skeleton {
  min-height: 180px;
}

.honor-hero__text {
  position: relative;
  z-index: 1;
  min-width: 0;
}

.honor-hero__eyebrow {
  font-size: 11px;
  letter-spacing: 0.08em;
  color: var(--gold-soft);
}

.honor-hero__title {
  margin: 10px 0 6px;
  font-family: var(--serif);
  font-size: 28px;
  font-weight: 600;
  line-height: 1.25;
  color: #FBF3E6;
}

.honor-hero__desc {
  max-width: 460px;
  font-size: 12.5px;
  line-height: 1.7;
  color: rgba(251, 243, 230, 0.72);
}

.honor-hero__trophy {
  flex: 0 0 66px;
  width: 66px;
  height: 66px;
  display: grid;
  place-items: center;
  border-radius: 50%;
  color: var(--gold);
  background: var(--gold-soft);
  border: 1px solid var(--gold);
  position: relative;
  z-index: 1;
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
  font-family: var(--serif);
  font-size: 14.5px;
  line-height: 1.7;
  color: var(--ink-2);
}

.honor-winner__story {
  margin-top: 6px;
  font-size: 12.5px;
  line-height: 1.75;
  color: var(--ink-2);
}

.honor-winner__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;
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
  align-items: flex-start;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 18px;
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

.honor-live__admin {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
}

.honor-admin {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.honor-admin__hint {
  font-size: 11.5px;
  color: var(--ink-3);
}

.honor-live__notice {
  margin-bottom: 14px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--sand);
  font-size: 12.5px;
  color: var(--ink-2);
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

.honor-footer {
  margin-top: 14px;
  font-size: 12px;
  color: var(--ink-3);
  text-align: center;
}

.remove-text {
  font-size: 13px;
  line-height: 1.75;
  color: var(--ink-2);
}

@media (max-width: 700px) {
  .honor-hero {
    padding: 22px 20px;
  }

  .honor-hero__title {
    font-size: 23px;
  }

  .honor-hero__trophy {
    display: none;
  }

  .honor-live__head {
    flex-direction: column;
  }

  .honor-live__admin {
    align-items: flex-start;
  }
}
</style>
