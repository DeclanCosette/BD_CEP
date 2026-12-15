import { api } from '@/api/client';

export type GameBadge = 'island_master' | 'veteran_newcomer' | 'qualified' | 'just_landed';

export const BADGE_NAMES: Record<GameBadge, string> = {
  island_master: '半岛通',
  veteran_newcomer: '老练新人',
  qualified: '入门合格',
  just_landed: '刚落地',
};

export const BADGE_DESCRIPTIONS: Record<GameBadge, string> = {
  island_master: '全对。你已经可以去带新人了。',
  veteran_newcomer: '只差一点点，错的那题值得再看一遍。',
  qualified: '基本流程清楚了，剩下的在工位上会更快。',
  just_landed: '不丢人，第一周本来就是这样。再来一遍会好很多。',
};

export interface GameBest {
  correctCount: number;
  totalCount: number;
  durationMs: number;
  badge: GameBadge;
}

export interface PublicQuestion {
  id: string;
  level: number;
  prompt: string;
  options: string[];
}

export interface GameQuestionsResponse {
  quizCode: string;
  title: string;
  subtitle: string;
  questionCount: number;
  estimatedMinutes: number;
  best: GameBest | null;
  questions: PublicQuestion[];
}

export interface AttemptStartResponse {
  id: string;
  quizCode: string;
  quizVersion: number;
  status: string;
  startedAt: string;
  expiresAt: string;
  totalCount: number;
  questions: PublicQuestion[];
}

export interface SubmitResponse {
  id: string;
  status: string;
  correctCount: number;
  totalCount: number;
  durationMs: number;
  badge: GameBadge;
  badgeName: string;
  pointsEarned: number;
  bestBefore: number;
  bestAfter: number;
  submittedAt: string;
  canShare: boolean;
}

export interface AttemptAnswer {
  questionId: string;
  selectedIndex: number;
  correctIndex: number | null;
  correct: boolean;
  explanation: string | null;
  prompt: string | null;
  options: string[];
}

export interface AttemptDetail {
  id: string;
  quizCode: string;
  status: string;
  correctCount: number;
  totalCount: number;
  durationMs: number;
  badge: GameBadge;
  badgeName: string;
  answers: AttemptAnswer[];
  sharePostId: string | null;
  startedAt: string;
  submittedAt: string | null;
}

export interface LeaderboardUser {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  avatarKey?: string | null;
}

export interface LeaderboardEntry {
  rank: number;
  user: LeaderboardUser;
  bestCorrect: number;
  bestDurationMs: number;
  badge: GameBadge;
}

export interface LeaderboardResponse {
  items: LeaderboardEntry[];
  nextCursor: string | null;
  total: number;
}

export interface MyAttempt {
  id: string;
  status: string;
  correctCount: number;
  totalCount: number;
  durationMs: number;
  badge: GameBadge | null;
  badgeName: string | null;
  startedAt: string;
  submittedAt: string | null;
}

export interface MyAttemptsResponse {
  best: GameBest | null;
  items: MyAttempt[];
}

export interface AdminQuestion {
  id: string;
  quizCode: string;
  level: number;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string | null;
  status: 'draft' | 'published' | 'archived' | string;
  sort: number;
  version: number;
  updatedAt: string;
}

export interface AdminQuestionList {
  items: AdminQuestion[];
  nextCursor: string | null;
  total?: number;
}

export interface QuestionInput {
  stem: string;
  options: string[];
  answerIndex: number;
  explanation?: string;
  status?: 'draft' | 'published' | 'archived';
  sort?: number;
}

export interface SubmitInput {
  answers: Array<{ questionId: string; selectedIndex: number }>;
  durationMs?: number;
  clientStartedAt?: string;
}

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function writeHeaders(): Record<string, string> {
  return { 'Idempotency-Key': idempotencyKey() };
}

export function getQuestions(quizCode = 'onboarding'): Promise<GameQuestionsResponse> {
  return api<GameQuestionsResponse>('/game/questions', { query: { quizCode } });
}

export function startAttempt(quizCode = 'onboarding'): Promise<AttemptStartResponse> {
  return api<AttemptStartResponse>('/game/attempts', {
    method: 'POST',
    body: { quizCode },
    headers: writeHeaders(),
  });
}

export function submitAttempt(id: string, input: SubmitInput): Promise<SubmitResponse> {
  return api<SubmitResponse>(`/game/attempts/${id}/submit`, {
    method: 'POST',
    body: input,
    headers: writeHeaders(),
  });
}

export function getAttempt(id: string): Promise<AttemptDetail> {
  return api<AttemptDetail>(`/game/attempts/${id}`);
}

export function getLeaderboard(limit = 20): Promise<LeaderboardResponse> {
  return api<LeaderboardResponse>('/game/leaderboard', { query: { limit } });
}

export function getMine(): Promise<MyAttemptsResponse> {
  return api<MyAttemptsResponse>('/game/mine');
}

export function listQuestions(status = 'all', cursor?: string): Promise<AdminQuestionList> {
  return api<AdminQuestionList>('/admin/game/questions', {
    query: { status, cursor, limit: 100 },
  });
}

export function createQuestion(input: QuestionInput): Promise<AdminQuestion> {
  return api<AdminQuestion>('/admin/game/questions', {
    method: 'POST',
    body: input,
    headers: writeHeaders(),
  });
}

export function updateQuestion(id: string, input: Partial<QuestionInput>): Promise<AdminQuestion> {
  return api<AdminQuestion>(`/admin/game/questions/${id}`, {
    method: 'PATCH',
    body: input,
    headers: writeHeaders(),
  });
}

export function archiveQuestion(id: string): Promise<void> {
  return api<void>(`/admin/game/questions/${id}`, {
    method: 'DELETE',
    headers: writeHeaders(),
  });
}

export function formatDurationMs(ms?: number | null): string {
  if (!ms || ms < 0) return '0 秒';
  const total = Math.round(ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  if (minutes <= 0) return `${seconds} 秒`;
  return `${minutes} 分 ${seconds} 秒`;
}

export function optionLetter(index: number): string {
  return String.fromCharCode(65 + index);
}
