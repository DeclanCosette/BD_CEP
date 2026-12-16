<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useInfiniteList } from '@/composables/useInfinite';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { useSessionStore } from '@/stores/session';
import { relativeTime } from '@/lib/date';
import { formatNumber } from '@/lib/format';
import BaseAvatar from '@/components/base/BaseAvatar.vue';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseChip from '@/components/base/BaseChip.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseProgress from '@/components/base/BaseProgress.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import {
  getLeaderboard,
  getMyLedger,
  getMyPoints,
  type PointsLedgerEntry,
  type PointsMe,
  type PointsRanking,
  type PointsRankingEntry,
  type PointsRule,
} from '../api';

const router = useRouter();
const session = useSessionStore();
const { can } = usePermission();
const toast = useToast();

/** 排行窗口固定近 90 天（20 模块口径），不做周期切换。 */
const RANKING_WINDOW = 90;

const me = ref<PointsMe | null>(null);
const ranking = ref<PointsRanking | null>(null);
const rules = ref<PointsRule[]>([]);
const loadingMe = ref(true);
const loadingRanking = ref(false);
const rankingError = ref(false);

const canRanking = computed(() => can('points.ranking.read'));
const canLedger = computed(() => can('points.ledger.read.self'));

const ledger = useInfiniteList<PointsLedgerEntry>(
  (cursor) => getMyLedger({ cursor, limit: 20 }),
  { immediate: false },
);

async function loadMe() {
  loadingMe.value = true;
  try {
    const data = await getMyPoints();
    me.value = data;
    rules.value = data.rules.filter((rule) => rule.active);
  } catch {
    toast.error('积分概览暂时没有加载出来，请稍后重试');
  } finally {
    loadingMe.value = false;
  }
}

async function loadRanking() {
  if (!canRanking.value) return;
  loadingRanking.value = true;
  rankingError.value = false;
  try {
    ranking.value = await getLeaderboard(RANKING_WINDOW);
  } catch {
    rankingError.value = true;
    toast.warn('排行榜暂时不可用，余额与流水不受影响');
  } finally {
    loadingRanking.value = false;
  }
}

onMounted(() => {
  void loadMe();
  void loadRanking();
  if (canLedger.value) void ledger.reload();
});

const entries = computed<PointsRankingEntry[]>(() => ranking.value?.personal ?? []);

const maxPoints = computed(() =>
  entries.value.reduce((max, entry) => Math.max(max, entry.points), 0),
);

function barWidth(entry: PointsRankingEntry): string {
  if (!maxPoints.value) return '0%';
  return `${Math.max(4, Math.round((entry.points / maxPoints.value) * 100))}%`;
}

function medalClass(rank: number): string {
  if (rank === 1) return 'is-gold';
  if (rank === 2) return 'is-silver';
  if (rank === 3) return 'is-bronze';
  return '';
}

const todayPercent = computed(() => {
  const data = me.value;
  if (!data || !data.dailyCap) return 0;
  return Math.min(100, Math.round((data.todayPoints / data.dailyCap) * 100));
});

const myRankText = computed(() => (me.value ? `第 ${me.value.rank.personal} 名` : '—'));
const myRankTotal = computed(() => (me.value ? `共 ${formatNumber(me.value.rank.total)} 人` : ''));

const pinned = computed(() => {
  const data = ranking.value;
  if (!data) return null;
  if (data.myRank) {
    return { rank: data.myRank.rank, points: data.myRank.points, total: data.myRank.total };
  }
  const mine = data.personal.find((entry) => entry.isMe);
  if (!mine) return null;
  return { rank: mine.rank, points: mine.points, total: me.value?.rank.total ?? 0 };
});

function rulePoints(rule: PointsRule): string {
  if (rule.points > 0) return `+${rule.points}`;
  return rule.eventType === 'game_completed' ? '按题数 ×5' : '动态计分';
}

function openHonor() {
  void router.push({ path: '/honor', query: { period: 'active_ranking' } });
}
</script>

<template>
  <div class="points-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">积分 · 内部激励</p>
        <h1 class="page-title">我的积分</h1>
        <p class="page-desc">每一分都来自日常的分享、回答与参与。积分只用于内部激励，不作考核。</p>
      </div>
      <div class="page-head__actions">
        <BaseButton variant="ghost" @click="openHonor">
          <BaseIcon name="trophy" :size="16" />
          看看荣誉榜
        </BaseButton>
      </div>
    </header>

    <section class="card points-hero" aria-label="积分概览">
      <div class="points-hero__main">
        <p class="points-hero__eyebrow">当前积分余额</p>
        <p class="points-hero__balance">
          <template v-if="loadingMe">—</template>
          <template v-else>{{ me ? formatNumber(me.balance) : '—' }}</template>
          <span class="points-hero__unit">分</span>
        </p>
        <p class="points-hero__hint">
          {{ session.user?.name ? `${session.user.name}，` : '' }}继续分享与参与，积分会慢慢积累起来。
        </p>
      </div>

      <div class="points-hero__stats">
        <div class="points-hero__stat">
          <p class="points-hero__value">
            {{ me ? formatNumber(me.windowPoints) : '—' }}
          </p>
          <p class="points-hero__label">近 {{ me?.windowDays ?? 90 }} 天积分</p>
        </div>

        <div class="points-hero__stat">
          <p class="points-hero__value">
            {{ me ? formatNumber(me.todayPoints) : '—' }}
            <span class="points-hero__cap">/ {{ me ? formatNumber(me.dailyCap) : '—' }}</span>
          </p>
          <p class="points-hero__label">今日积分 / 日上限</p>
          <BaseProgress
            class="points-hero__progress"
            :value="todayPercent"
            :max="100"
            label="今日积分完成度"
          />
        </div>

        <button type="button" class="points-hero__rank" @click="openHonor">
          <span class="points-hero__label">我的排名</span>
          <span class="points-hero__rank-value">{{ myRankText }}</span>
          <span class="points-hero__rank-total">{{ myRankTotal }}</span>
          <BaseIcon name="arrowRight" :size="15" />
        </button>
      </div>
    </section>

    <div class="points-grid">
      <main class="points-main">
        <section class="card points-board" aria-label="积分排行榜">
          <header class="points-board__head">
            <div>
              <h2 class="points-board__title">
                <BaseIcon name="trophy" :size="18" />
                积分排行
              </h2>
              <p class="points-board__sub">
                近 {{ ranking?.windowDays ?? RANKING_WINDOW }} 天积分
                <template v-if="ranking"> · 更新于 {{ relativeTime(ranking.asOf) }}</template>
              </p>
            </div>
            <span class="points-board__hint">窗口固定近 90 天</span>
          </header>

          <div v-if="!canRanking" class="points-board__state">
            <BaseEmpty title="暂无查看排行的权限" desc="可以联系管理员开通排行查看权限。" icon="lock" />
          </div>

          <div v-else-if="loadingRanking" class="points-board__state">
            <div class="points-board__skeleton">
              <BaseSkeleton height="52px" :count="6" rounded="10px" />
            </div>
          </div>

          <div v-else-if="rankingError" class="points-board__state points-board__state--row">
            <p class="points-board__error">排行榜暂时没有加载出来。</p>
            <BaseButton size="sm" variant="ghost" @click="loadRanking">重试</BaseButton>
          </div>

          <div v-else-if="entries.length === 0" class="points-board__state">
            <BaseEmpty title="这一期还没有人上榜" desc="发帖、回答或参与活动，就会出现在这里。" icon="trophy" />
          </div>

          <template v-else>
            <ol class="rank-list" aria-label="积分排行">
              <li
                v-for="entry in entries"
                :key="entry.userId"
                class="rank-row"
                :class="{
                  'is-top': entry.rank <= 3,
                  'is-me': entry.isMe,
                }"
              >
                <span class="rank-row__rank" :class="medalClass(entry.rank)">{{ entry.rank }}</span>
                <BaseAvatar
                  :name="entry.name"
                  :src="entry.avatarUrl"
                  :seed="entry.userId"
                  size="sm"
                />
                <div class="rank-row__who">
                  <p class="rank-row__name">
                    {{ entry.name }}
                    <BaseChip v-if="entry.isMe" tone="accent">我</BaseChip>
                  </p>
                  <p class="rank-row__dept">{{ entry.dept || '—' }}</p>
                </div>
                <div class="rank-row__bar" aria-hidden="true">
                  <span class="rank-row__bar-fill" :style="{ width: barWidth(entry) }" />
                </div>
                <span class="rank-row__points">{{ formatNumber(entry.points) }}</span>
              </li>
            </ol>

            <div v-if="pinned" class="rank-pin">
              <span class="rank-pin__label">我的排名</span>
              <span class="rank-pin__rank">第 {{ pinned.rank }} 名</span>
              <span class="rank-pin__total">共 {{ formatNumber(pinned.total) }} 人</span>
              <span class="rank-pin__points">{{ formatNumber(pinned.points) }} 分</span>
            </div>
          </template>
        </section>
      </main>

      <aside class="points-side">
        <section class="card points-rules" aria-label="积分规则">
          <header class="points-side__head">
            <h2 class="points-side__title">
              <BaseIcon name="book" :size="17" />
              积分规则
            </h2>
            <p class="points-side__sub">积分怎么来</p>
          </header>

          <div v-if="loadingMe" class="points-rules__skeleton">
            <BaseSkeleton height="14px" :count="6" />
          </div>
          <ul v-else-if="rules.length" class="rule-list">
            <li v-for="rule in rules" :key="rule.eventType" class="rule-row">
              <span class="rule-row__label">{{ rule.label }}</span>
              <span class="rule-row__points">{{ rulePoints(rule) }}</span>
              <span class="rule-row__cap">
                {{ rule.dailyCap > 0 ? `日上限 ${rule.dailyCap}` : '不限' }}
              </span>
            </li>
          </ul>
          <p v-else class="points-side__empty">规则暂未加载出来，稍后再看看。</p>

          <p class="points-rules__note">
            积分仅用于内部激励，不作为考核、薪酬或人事依据。
          </p>
        </section>

        <section v-if="canLedger" class="card points-ledger" aria-label="最近积分流水">
          <header class="points-side__head">
            <h2 class="points-side__title">
              <BaseIcon name="clock" :size="17" />
              最近流水
            </h2>
            <p class="points-side__sub">每一分都有来处</p>
          </header>

          <div v-if="ledger.loading.value" class="points-ledger__skeleton">
            <BaseSkeleton height="16px" :count="5" />
          </div>

          <div v-else-if="ledger.error.value" class="points-ledger__state">
            <p>流水暂时没有加载出来。</p>
            <BaseButton size="sm" variant="ghost" @click="ledger.reload()">重试</BaseButton>
          </div>

          <BaseEmpty
            v-else-if="ledger.items.value.length === 0"
            title="还没有积分流水"
            desc="参与一次活动或回答一个问题，就会记下第一笔。"
            icon="points"
          />

          <template v-else>
            <ul class="ledger-list">
              <li v-for="item in ledger.items.value" :key="item.id" class="ledger-row">
                <div class="ledger-row__body">
                  <p class="ledger-row__label">{{ item.label }}</p>
                  <p class="ledger-row__time">{{ relativeTime(item.createdAt) }}</p>
                </div>
                <span
                  class="ledger-row__points"
                  :class="item.points < 0 ? 'is-minus' : 'is-plus'"
                >
                  {{ item.points > 0 ? '+' : '' }}{{ item.points }}
                </span>
              </li>
            </ul>

            <div v-if="ledger.hasMore.value" class="points-ledger__more">
              <BaseButton size="sm" variant="ghost" :loading="ledger.loadingMore.value" @click="ledger.loadMore()">
                加载更多
              </BaseButton>
            </div>
          </template>
        </section>
      </aside>
    </div>
  </div>
</template>

<style scoped>
/* ---------- Hero ---------- */
.points-hero {
  display: flex;
  align-items: stretch;
  gap: 24px;
  padding: 26px 28px;
  margin-bottom: 16px;
  border-radius: var(--r-lg);
  background: linear-gradient(135deg, var(--card) 0%, var(--sand) 100%);
  box-shadow: var(--sh-1);
}

.points-hero__main {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  justify-content: center;
}

.points-hero__eyebrow {
  font-size: 12px;
  letter-spacing: 0.12em;
  color: var(--ink-3);
}

.points-hero__balance {
  margin-top: 6px;
  font-family: var(--serif);
  font-size: clamp(40px, 6vw, 56px);
  font-weight: 600;
  line-height: 1.1;
  color: var(--accent);
  white-space: nowrap;
}

.points-hero__unit {
  margin-left: 8px;
  font-family: var(--font, sans-serif);
  font-size: 14px;
  font-weight: 400;
  color: var(--ink-3);
}

.points-hero__hint {
  margin-top: 8px;
  font-size: 12.5px;
  color: var(--ink-3);
}

.points-hero__stats {
  flex: 0 0 auto;
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  align-items: stretch;
}

.points-hero__stat,
.points-hero__rank {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  min-width: 112px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: var(--r);
  background: var(--card);
  text-align: left;
}

.points-hero__value {
  font-family: var(--serif);
  font-size: 22px;
  font-weight: 600;
  line-height: 1.2;
  color: var(--ink);
  white-space: nowrap;
}

.points-hero__cap {
  font-size: 12px;
  font-weight: 400;
  color: var(--ink-3);
}

.points-hero__label {
  font-size: 11.5px;
  color: var(--ink-3);
}

.points-hero__progress {
  margin-top: 6px;
}

.points-hero__rank {
  position: relative;
  cursor: pointer;
  transition: border-color 0.16s ease, box-shadow 0.16s ease;
}

.points-hero__rank:hover {
  border-color: var(--gold);
  box-shadow: var(--sh-2);
}

.points-hero__rank-value {
  font-family: var(--serif);
  font-size: 20px;
  font-weight: 600;
  color: var(--gold);
  white-space: nowrap;
}

.points-hero__rank-total {
  font-size: 11.5px;
  color: var(--ink-3);
}

.points-hero__rank :deep(svg) {
  position: absolute;
  right: 12px;
  bottom: 12px;
  color: var(--ink-3);
}

/* ---------- 两列 ---------- */
.points-grid {
  display: grid;
  grid-template-columns: 1.45fr 1fr;
  gap: 14px;
  align-items: start;
}

.points-main,
.points-side {
  min-width: 0;
}

.points-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* ---------- 排行 ---------- */
.points-board {
  padding: 20px 22px 16px;
}

.points-board__head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  margin-bottom: 14px;
}

.points-board__title,
.points-side__title {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 17px;
}

.points-board__title :deep(svg) {
  color: var(--gold);
}

.points-board__sub,
.points-side__sub {
  margin-top: 4px;
  font-size: 12px;
  color: var(--ink-3);
}

.period-tabs {
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: var(--sand);
}

.points-board__hint {
  font-size: 11.5px;
  color: var(--ink-3);
  white-space: nowrap;
}

.period-tab {
  height: 28px;
  padding: 0 13px;
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--ink-2);
  white-space: nowrap;
  transition: background 0.16s ease, color 0.16s ease;
}

.period-tab.is-active {
  background: var(--card);
  color: var(--ink);
  box-shadow: var(--sh-1);
}

.rank-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
}

.rank-row {
  display: grid;
  grid-template-columns: 26px 34px minmax(0, 1fr) 96px 46px;
  align-items: center;
  gap: 12px;
  padding: 10px 8px;
  border-bottom: 1px solid var(--line);
  border-radius: 8px;
}

.rank-row:last-child {
  border-bottom: 0;
}

.rank-row.is-top {
  background: var(--sand);
}

.rank-row.is-me {
  box-shadow: inset 0 0 0 1px var(--accent);
}

.rank-row__rank {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border-radius: 7px;
  font-family: var(--serif);
  font-size: 13px;
  font-weight: 600;
  color: var(--ink-3);
  background: var(--sand);
}

.rank-row__rank.is-gold {
  background: var(--gold);
  color: var(--card);
}

.rank-row__rank.is-silver {
  background: var(--ink-3);
  color: var(--card);
}

.rank-row__rank.is-bronze {
  background: var(--accent);
  color: var(--card);
}

.rank-row__who {
  min-width: 0;
}

.rank-row__name {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 14px;
  font-weight: 500;
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rank-row__dept {
  font-size: 11.5px;
  color: var(--ink-3);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rank-row__bar {
  height: 6px;
  border-radius: 999px;
  background: var(--sand);
  overflow: hidden;
}

.rank-row__bar-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--olive);
}

.rank-row.is-top .rank-row__bar-fill {
  background: var(--gold);
}

.rank-row__points {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
  text-align: right;
  white-space: nowrap;
}

.rank-pin {
  display: flex;
  align-items: center;
  gap: 10px;
  margin-top: 12px;
  padding: 11px 14px;
  border: 1px dashed var(--accent);
  border-radius: var(--r);
  background: var(--card);
  font-size: 12.5px;
  color: var(--ink-2);
}

.rank-pin__label {
  color: var(--ink-3);
}

.rank-pin__rank {
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  color: var(--accent);
}

.rank-pin__total {
  color: var(--ink-3);
}

.rank-pin__points {
  margin-left: auto;
  font-family: var(--serif);
  font-size: 15px;
  font-weight: 600;
  color: var(--ink);
}

.points-board__state {
  padding: 18px 0 8px;
}

.points-board__state--row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.points-board__error {
  font-size: 13px;
  color: var(--ink-2);
}

.points-board__skeleton {
  padding: 4px 0;
}

/* ---------- 规则 / 流水 ---------- */
.points-rules,
.points-ledger {
  padding: 18px 20px;
}

.points-side__head {
  margin-bottom: 12px;
}

.points-side__title :deep(svg) {
  color: var(--accent);
}

.rule-list,
.ledger-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.rule-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 54px 72px;
  align-items: center;
  gap: 8px;
  padding: 8px 0;
  border-bottom: 1px solid var(--line);
  font-size: 13px;
}

.rule-row:last-child {
  border-bottom: 0;
}

.rule-row__label {
  color: var(--ink);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rule-row__points {
  font-family: var(--serif);
  font-weight: 600;
  color: var(--accent);
  text-align: right;
  white-space: nowrap;
}

.rule-row__cap {
  font-size: 11px;
  color: var(--ink-3);
  text-align: right;
  white-space: nowrap;
}

.points-rules__note {
  margin-top: 14px;
  padding-top: 12px;
  border-top: 1px dashed var(--line);
  font-size: 11.5px;
  line-height: 1.6;
  color: var(--ink-3);
}

.points-side__empty {
  font-size: 12.5px;
  color: var(--ink-3);
}

.ledger-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 9px 0;
  border-bottom: 1px solid var(--line);
}

.ledger-row:last-child {
  border-bottom: 0;
}

.ledger-row__label {
  font-size: 13px;
  color: var(--ink);
}

.ledger-row__time {
  margin-top: 1px;
  font-size: 11px;
  color: var(--ink-3);
}

.ledger-row__points {
  font-family: var(--serif);
  font-size: 14px;
  font-weight: 600;
  white-space: nowrap;
}

.ledger-row__points.is-plus {
  color: var(--olive);
}

.ledger-row__points.is-minus {
  color: var(--accent);
}

.points-ledger__more {
  display: flex;
  justify-content: center;
  padding-top: 12px;
}

.points-ledger__state {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  font-size: 12.5px;
  color: var(--ink-2);
}

/* ---------- 响应式 ---------- */
@media (max-width: 1180px) {
  .points-hero {
    flex-direction: column;
    gap: 18px;
  }

  .points-hero__stats {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
}

@media (max-width: 980px) {
  .points-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .points-hero {
    padding: 22px 20px;
  }

  .points-hero__stats {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .points-hero__rank {
    grid-column: span 2;
  }

  .points-board,
  .points-rules,
  .points-ledger {
    padding: 16px 14px;
  }

  .rank-row {
    grid-template-columns: 22px 30px minmax(0, 1fr) 42px;
    gap: 9px;
  }

  .rank-row__bar {
    display: none;
  }

  .rank-pin {
    flex-wrap: wrap;
  }

  .rank-pin__points {
    margin-left: 0;
  }
}
</style>
