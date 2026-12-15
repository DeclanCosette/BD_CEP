<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import BaseButton from '@/components/base/BaseButton.vue';
import BaseCard from '@/components/base/BaseCard.vue';
import BaseIcon from '@/components/base/BaseIcon.vue';
import BaseSkeleton from '@/components/base/BaseSkeleton.vue';
import BaseEmpty from '@/components/base/BaseEmpty.vue';
import { usePermission } from '@/composables/usePermission';
import { useToast } from '@/composables/useToast';
import { ApiError } from '@/api/client';
import GameIntro from '../components/GameIntro.vue';
import GameQuiz from '../components/GameQuiz.vue';
import GameResult from '../components/GameResult.vue';
import LeaderboardPanel from '../components/LeaderboardPanel.vue';
import QuestionManager from '../components/QuestionManager.vue';
import {
  formatDurationMs,
  getAttempt,
  getLeaderboard,
  getMine,
  getQuestions,
  startAttempt,
  submitAttempt,
  type AttemptDetail,
  type GameQuestionsResponse,
  type LeaderboardEntry,
  type MyAttempt,
  type PublicQuestion,
  type SubmitResponse,
} from '../api';

type Stage = 'intro' | 'quiz' | 'result';
type View = 'play' | 'rank';

const route = useRoute();
const toast = useToast();
const { can } = usePermission();

const loading = ref(true);
const loadError = ref('');
const emptyQuiz = ref(false);
const info = ref<GameQuestionsResponse | null>(null);

const stage = ref<Stage>('intro');
const view = ref<View>('play');
const starting = ref(false);
const submitting = ref(false);
const restarting = ref(false);

const attemptId = ref<string | null>(null);
const questions = ref<PublicQuestion[]>([]);
const answers = ref<Record<string, number>>({});
const startedAt = ref<number>(0);
const result = ref<AttemptDetail | null>(null);
const resultPoints = ref<number | null>(null);

const rankLoading = ref(false);
const rankItems = ref<LeaderboardEntry[]>([]);
const rankTotal = ref(0);
const rankLoaded = ref(false);

const managerOpen = ref(false);
const canManage = computed(() => can('game.manage'));
const canPlay = computed(() => can('game.play'));

const myAttempts = ref<MyAttempt[]>([]);
const myBest = ref<{ correctCount: number; totalCount: number } | null>(null);

const sidebarRank = computed(() => rankItems.value.slice(0, 3));

async function loadInfo() {
  loading.value = true;
  loadError.value = '';
  emptyQuiz.value = false;
  try {
    info.value = await getQuestions();
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'GAME_QUESTION_NOT_FOUND' || e.status === 404)) {
      emptyQuiz.value = true;
    } else {
      loadError.value = e instanceof ApiError ? e.message : '题库加载失败，请稍后重试';
    }
  } finally {
    loading.value = false;
  }
}

async function loadRank(force = false) {
  if (rankLoaded.value && !force) return;
  rankLoading.value = true;
  try {
    const data = await getLeaderboard(20);
    rankItems.value = data.items;
    rankTotal.value = data.total;
    rankLoaded.value = true;
  } catch {
    rankItems.value = [];
  } finally {
    rankLoading.value = false;
  }
}

async function loadAttempt(id: string) {
  loading.value = true;
  loadError.value = '';
  try {
    const detail = await getAttempt(id);
    result.value = detail;
    resultPoints.value = null;
    stage.value = 'result';
    view.value = 'play';
  } catch (e) {
    loadError.value = e instanceof ApiError ? e.message : '闯关记录加载失败';
  } finally {
    loading.value = false;
  }
}

async function begin() {
  if (!canPlay.value) {
    toast.warn('当前账号没有答题权限');
    return;
  }
  starting.value = true;
  try {
    const attempt = await startAttempt();
    attemptId.value = attempt.id;
    questions.value = attempt.questions;
    answers.value = {};
    startedAt.value = Date.now();
    result.value = null;
    resultPoints.value = null;
    stage.value = 'quiz';
    view.value = 'play';
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '开始失败，请稍后重试');
  } finally {
    starting.value = false;
  }
}

async function submit() {
  if (!attemptId.value) return;
  const payload = questions.value.map((question) => ({
    questionId: question.id,
    selectedIndex: answers.value[question.id] ?? 0,
  }));
  const missing = payload.filter((answer) => answers.value[answer.questionId] === undefined);
  if (missing.length > 0) {
    toast.warn('还有题目未作答');
    return;
  }
  submitting.value = true;
  try {
    const response: SubmitResponse = await submitAttempt(attemptId.value, {
      answers: payload,
      durationMs: Math.max(0, Date.now() - startedAt.value),
      clientStartedAt: new Date(startedAt.value).toISOString(),
    });
    resultPoints.value = response.pointsEarned;
    try {
      result.value = await getAttempt(attemptId.value);
    } catch {
      result.value = {
        id: response.id,
        quizCode: 'onboarding',
        status: response.status,
        correctCount: response.correctCount,
        totalCount: response.totalCount,
        durationMs: response.durationMs,
        badge: response.badge,
        badgeName: response.badgeName,
        answers: [],
        sharePostId: null,
        startedAt: new Date(startedAt.value).toISOString(),
        submittedAt: response.submittedAt,
      };
    }
    stage.value = 'result';
    if (response.pointsEarned > 0) {
      toast.success(`刷新最好成绩，+${response.pointsEarned} 积分`);
    }
    void loadRank(true);
    void refreshBest();
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '提交失败，答案已保留，请重试');
  } finally {
    submitting.value = false;
  }
}

async function restart() {
  restarting.value = true;
  try {
    const attempt = await startAttempt();
    attemptId.value = attempt.id;
    questions.value = attempt.questions;
    answers.value = {};
    startedAt.value = Date.now();
    result.value = null;
    resultPoints.value = null;
    stage.value = 'quiz';
    view.value = 'play';
  } catch (e) {
    toast.error(e instanceof ApiError ? e.message : '开始失败，请稍后重试');
  } finally {
    restarting.value = false;
  }
}

async function refreshBest() {
  try {
    info.value = await getQuestions();
  } catch {
    /* 静默：最好成绩刷新失败不影响结果页 */
  }
  void loadMine();
}

async function loadMine() {
  try {
    const data = await getMine();
    myBest.value = data.best;
    myAttempts.value = data.items.slice(0, 3);
  } catch {
    /* 静默：右栏降级 */
  }
}

function openAttempt(attempt: MyAttempt) {
  if (attempt.status !== 'submitted') return;
  void loadAttempt(attempt.id);
}

function shortDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1}.${`${date.getDate()}`.padStart(2, '0')}`;
}

function openRank() {
  view.value = 'rank';
  void loadRank();
}

onMounted(async () => {
  const attempt = typeof route.query.attempt === 'string' ? route.query.attempt : '';
  if (attempt) {
    await loadAttempt(attempt);
    void loadRank();
    void loadMine();
    return;
  }
  await loadInfo();
  void loadRank();
  void loadMine();
});
</script>

<template>
  <div class="game-page">
    <header class="page-head">
      <div class="page-head__text">
        <p class="eyebrow">玩与学 · 新员工</p>
        <h1 class="page-title">新员工入职闯关</h1>
        <p class="page-desc">6 关，答完就知道第一周该找谁。午休五分钟，答错也会告诉你为什么。</p>
      </div>
      <div class="page-head__actions">
        <router-link class="btn btn--ghost" to="/apps">
          <BaseIcon name="app" :size="15" /> 应用中心
        </router-link>
        <BaseButton v-if="canManage" variant="ghost" @click="managerOpen = true">
          <BaseIcon name="edit" :size="15" /> 题库管理
        </BaseButton>
      </div>
    </header>

    <div class="game-wrap">
      <div class="game-main">
        <div class="game-switch">
          <button
            type="button"
            class="game-switch__item"
            :class="{ 'is-active': view === 'play' }"
            @click="view = 'play'"
          >
            闯关
          </button>
          <button
            type="button"
            class="game-switch__item"
            :class="{ 'is-active': view === 'rank' }"
            @click="openRank"
          >
            排行榜
          </button>
        </div>

        <BaseCard class="game-stage">
          <div v-if="loading" class="game-stage__inner">
            <BaseSkeleton height="62px" width="62px" rounded="18px" />
            <BaseSkeleton height="20px" width="60%" />
            <BaseSkeleton height="13px" width="80%" />
            <BaseSkeleton height="13px" width="64%" />
            <BaseSkeleton height="46px" width="160px" rounded="12px" />
          </div>

          <div v-else-if="view === 'rank'" class="game-stage__inner game-stage__inner--top">
            <LeaderboardPanel :items="rankItems" :loading="rankLoading" :total="rankTotal" />
          </div>

          <div v-else-if="loadError" class="game-stage__inner">
            <BaseEmpty title="加载失败" :desc="loadError" icon="info">
              <BaseButton size="sm" @click="loadInfo">重试</BaseButton>
            </BaseEmpty>
          </div>

          <div v-else-if="emptyQuiz" class="game-stage__inner">
            <BaseEmpty
              title="题库准备中，稍后再来"
              desc="HR 正在整理第一周的常见问题。"
              icon="game"
            />
          </div>

          <div v-else-if="stage === 'intro' && info" class="game-stage__inner">
            <GameIntro
              :title="info.title"
              :subtitle="info.subtitle"
              :question-count="info.questionCount"
              :estimated-minutes="info.estimatedMinutes"
              :best="info.best"
              :loading="starting"
              :can-play="canPlay"
              @start="begin"
            />
          </div>

          <div v-else-if="stage === 'quiz'" class="game-stage__inner game-stage__inner--top">
            <GameQuiz v-model:answers="answers" :questions="questions" :submitting="submitting" @submit="submit" />
          </div>

          <div v-else-if="stage === 'result' && result" class="game-stage__inner game-stage__inner--top">
            <GameResult
              :detail="result"
              :restarting="restarting"
              :points-earned="resultPoints"
              :can-share="canPlay"
              @restart="restart"
              @rank="openRank"
            />
          </div>

          <div v-else class="game-stage__inner">
            <BaseEmpty title="暂时没有可进行的闯关" desc="请刷新页面后再试。" icon="game">
              <BaseButton size="sm" @click="loadInfo">刷新</BaseButton>
            </BaseEmpty>
          </div>
        </BaseCard>
      </div>

      <aside class="game-side">
        <BaseCard class="side-card" title="为什么做成游戏">
          <p class="side-copy">
            新员工培训最大的问题是「听过但记不住」。把高频问题做成闯关，午休 5 分钟，答错当场解释，比发一本手册有效。
          </p>
        </BaseCard>

        <BaseCard class="side-card" title="可以复用的场景">
          <ul class="game-scenes">
            <li>产品知识闯关（销售新人）</li>
            <li>安全与合规测验（全员年度）</li>
            <li>价值观词条小测（文化月）</li>
            <li>培训营结营测验（AI 孵化营）</li>
          </ul>
        </BaseCard>

        <BaseCard class="side-card">
          <template #header>
            <div class="side-head">
              <h3 class="side-card__title">排行榜</h3>
              <button type="button" class="side-link" @click="openRank">完整榜单</button>
            </div>
          </template>
          <div v-if="rankLoading" class="stack">
            <BaseSkeleton height="28px" :count="3" rounded="8px" />
          </div>
          <BaseEmpty
            v-else-if="sidebarRank.length === 0"
            title="还没有人通关"
            desc="完成一次闯关，就会出现在这里。"
            icon="trophy"
          />
          <ol v-else class="rank-list">
            <li v-for="entry in sidebarRank" :key="entry.user.id">
              <i>{{ entry.rank }}</i>
              <span>{{ entry.user.displayName }}</span>
              <b>{{ entry.bestCorrect }}/6</b>
            </li>
          </ol>
        </BaseCard>

        <BaseCard v-if="myAttempts.length" class="side-card">
          <template #header>
            <h3 class="side-card__title">我的闯关</h3>
          </template>
          <p v-if="myBest" class="side-best">
            最好成绩 <b>{{ myBest.correctCount }}/{{ myBest.totalCount }}</b>
          </p>
          <ul class="my-list">
            <li v-for="item in myAttempts" :key="item.id">
              <button
                type="button"
                class="my-item"
                :disabled="item.status !== 'submitted'"
                @click="openAttempt(item)"
              >
                <span class="my-item__date">{{ shortDate(item.startedAt) }}</span>
                <span class="my-item__badge">
                  {{ item.status === 'submitted' ? item.badgeName : item.status === 'abandoned' ? '未完成' : '进行中' }}
                </span>
                <span class="my-item__score">
                  {{ item.status === 'submitted' ? `${item.correctCount}/${item.totalCount}` : '—' }}
                </span>
                <span v-if="item.status === 'submitted'" class="my-item__time">
                  {{ formatDurationMs(item.durationMs) }}
                </span>
              </button>
            </li>
          </ul>
        </BaseCard>
      </aside>
    </div>

    <QuestionManager v-if="canManage" v-model:open="managerOpen" />
  </div>
</template>

<style scoped>
.game-wrap {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 300px;
  gap: 22px;
  align-items: start;
}

.game-main {
  min-width: 0;
}

.game-switch {
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--sand);
  margin-bottom: 14px;
}

.game-switch__item {
  height: 30px;
  padding: 0 16px;
  border-radius: 8px;
  font-size: 12.5px;
  color: var(--ink-3);
  display: inline-flex;
  align-items: center;
}

.game-switch__item.is-active {
  background: var(--card);
  color: var(--ink);
  box-shadow: var(--sh-1);
}

.game-stage {
  min-height: 460px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  padding: 30px 34px;
}

.game-stage__inner {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 10px;
  width: 100%;
}

.game-stage__inner--top {
  justify-content: flex-start;
}

.game-side {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.side-card {
  padding: 18px 20px;
}

.side-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.side-head .side-card__title {
  margin-bottom: 0;
}

.side-link {
  font-size: 11.5px;
  color: var(--ink-3);
}

.side-link:hover {
  color: var(--accent);
}

.side-copy {
  font-size: 12px;
  line-height: 1.75;
  color: var(--ink-2);
}

.game-scenes {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 7px;
}

.game-scenes li {
  position: relative;
  padding-left: 16px;
  font-size: 12px;
  line-height: 1.7;
  color: var(--ink-2);
}

.game-scenes li::before {
  content: '';
  position: absolute;
  left: 3px;
  top: 8px;
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--accent);
}

.rank-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 9px;
}

.rank-list li {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12.5px;
  color: var(--ink-2);
}

.rank-list i {
  font-style: normal;
  font-family: var(--serif);
  font-size: 12px;
  color: var(--ink-3);
  width: 16px;
  flex: 0 0 auto;
}

.rank-list span {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rank-list b {
  font-weight: 500;
  color: var(--accent-d);
}

.side-best {
  font-size: 12px;
  color: var(--ink-3);
  margin-bottom: 8px;
}

.side-best b {
  font-family: var(--serif);
  font-size: 15px;
  color: var(--accent-d);
}

.my-list {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.my-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  padding: 7px 8px;
  border-radius: 8px;
  font-size: 12px;
  color: var(--ink-2);
  text-align: left;
  transition: background 0.16s ease;
}

.my-item:hover:not(:disabled) {
  background: var(--sand);
}

.my-item:disabled {
  cursor: default;
  opacity: 0.7;
}

.my-item__date {
  color: var(--ink-3);
  width: 38px;
  flex: 0 0 auto;
}

.my-item__badge {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.my-item__score {
  color: var(--accent-d);
  font-weight: 500;
}

.my-item__time {
  color: var(--ink-3);
  font-size: 11px;
  flex: 0 0 auto;
}

@media (max-width: 980px) {
  .game-wrap {
    grid-template-columns: minmax(0, 1fr);
  }
}

@media (max-width: 700px) {
  .game-stage {
    padding: 22px 18px;
    min-height: 420px;
  }
}
</style>
