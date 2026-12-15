import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type HonorPeriodStatus = 'draft' | 'open' | 'closed' | 'published';
export type HonorCandidateStatus = 'active' | 'withdrawn';

export interface HonorMyVote {
  candidateUserId: string;
  votedAt: string;
}

export interface HonorPeriodSummary {
  id: string;
  code: string;
  label: string;
  title: string;
  status: HonorPeriodStatus;
  deadline: string | null;
  candidateCount: number;
  totalVotes: number;
  resultsPublished: boolean;
  publishedAt: string | null;
  myVote: HonorMyVote | null;
  canVote: boolean;
}

export interface HonorCandidate {
  userId: string;
  name: string;
  dept: string;
  title: string;
  avatarUrl: string | null;
  reason: string;
  voteCount: number;
  votePercent: number;
  votedByMe: boolean;
  status: HonorCandidateStatus;
  nominationDept: string;
  tags: string[];
}

export interface HonorPeriodInfo {
  id: string;
  code: string;
  label: string;
  title: string;
  description: string;
  rules: string;
  status: HonorPeriodStatus;
  deadline: string | null;
  openedAt: string | null;
  closedAt: string | null;
  publishedAt: string | null;
  candidateCount: number;
  totalVotes: number;
}

export interface HonorPeriodDetail {
  period: HonorPeriodInfo;
  candidates: HonorCandidate[];
  myVote: HonorMyVote | null;
  eligibility: { eligible: boolean; reason: string };
  permissions: { canVote: boolean; canManage: boolean };
  serverTime: string;
}

export interface HonorResultWinner {
  rank: number;
  featured: boolean;
  userId: string;
  name: string;
  dept: string;
  title: string;
  avatarUrl: string | null;
  award: string;
  quote: string;
  story: string;
  tags: string[];
  voteCount: number;
}

export interface HonorResults {
  periodId: string;
  periodCode: string;
  label: string;
  title: string;
  publishedAt: string | null;
  totalVotes: number;
  participantCount: number;
  winners: HonorResultWinner[];
}

export interface HonorVoteResult {
  voteId: string;
  periodId: string;
  candidateUserId: string;
  voteCount: number;
  totalVotes: number;
  myVote: HonorMyVote;
  changedFrom: string | null;
  votedAt: string;
}

export interface HonorPeriodListParams {
  status?: 'all' | 'open' | 'closed' | 'published';
  cursor?: string;
  limit?: number;
  includeDraft?: boolean;
}

export function listHonorPeriods(
  params: HonorPeriodListParams = {},
): Promise<Paginated<HonorPeriodSummary>> {
  return api<Paginated<HonorPeriodSummary>>('/honor/periods', {
    query: {
      status: params.status,
      cursor: params.cursor,
      limit: params.limit,
      includeDraft: params.includeDraft,
    },
  });
}

export function getHonorPeriod(code: string): Promise<HonorPeriodDetail> {
  return api<HonorPeriodDetail>(`/honor/${encodeURIComponent(code)}`);
}

export function getHonorResults(code: string): Promise<HonorResults> {
  return api<HonorResults>(`/honor/${encodeURIComponent(code)}/results`);
}

export function voteHonorCandidate(period: string, userId: string): Promise<HonorVoteResult> {
  return api<HonorVoteResult>(
    `/honor/${encodeURIComponent(period)}/candidates/${encodeURIComponent(userId)}/vote`,
    { method: 'POST', body: { source: 'web' } },
  );
}

export function unvoteHonorCandidate(period: string, userId: string): Promise<void> {
  return api<void>(
    `/honor/${encodeURIComponent(period)}/candidates/${encodeURIComponent(userId)}/vote`,
    { method: 'DELETE' },
  );
}

export interface CreateHonorPeriodInput {
  code: string;
  label: string;
  title: string;
  description?: string;
  rules?: string;
  deadline: string;
}

export interface HonorPeriodCreated {
  id: string;
  code: string;
  label: string;
  title: string;
  status: HonorPeriodStatus;
  deadline: string | null;
  candidateCount: number;
  createdAt: string;
}

export interface HonorOpenResult {
  id: string;
  code: string;
  status: HonorPeriodStatus;
  openedAt: string;
  candidateCount: number;
}

export interface HonorCloseResult {
  id: string;
  code: string;
  status: HonorPeriodStatus;
  closedAt: string | null;
  totalVotes: number;
}

export interface PublishHonorWinnerInput {
  userId: string;
  rank: number;
  award: string;
  quote: string;
  story: string;
  tags: string[];
}

export interface PublishHonorPeriodInput {
  confirm: true;
  note?: string;
  winners: PublishHonorWinnerInput[];
}

export interface HonorPublishResult {
  periodId: string;
  periodCode: string;
  status: HonorPeriodStatus;
  publishedAt: string;
  winnerCount: number;
  notifiedUserCount: number;
}

export function createHonorPeriod(input: CreateHonorPeriodInput): Promise<HonorPeriodCreated> {
  return api<HonorPeriodCreated>('/admin/honor/periods', { method: 'POST', body: input });
}

export function openHonorPeriod(id: string): Promise<HonorOpenResult> {
  return api<HonorOpenResult>(`/admin/honor/periods/${encodeURIComponent(id)}/open`, {
    method: 'POST',
    body: { confirm: true },
  });
}

export function closeHonorPeriod(id: string, reason: string): Promise<HonorCloseResult> {
  return api<HonorCloseResult>(`/admin/honor/periods/${encodeURIComponent(id)}/close`, {
    method: 'POST',
    body: { reason, confirm: true },
  });
}

export function publishHonorPeriod(
  id: string,
  input: PublishHonorPeriodInput,
): Promise<HonorPublishResult> {
  return api<HonorPublishResult>(`/admin/honor/periods/${encodeURIComponent(id)}/publish`, {
    method: 'POST',
    body: input,
  });
}

/* ---------------------------------------------------------------- 候选人管理 */

export interface HonorMemberOption {
  id: string;
  name: string;
  deptId: string | null;
  dept: string | null;
  title: string | null;
  role: string;
  status: string;
  avatarUrl: string | null;
}

/** 搜索在职成员（复用管理端成员列表接口，需 admin.members.read）。 */
export function searchHonorMembers(q = '', limit = 50): Promise<Paginated<HonorMemberOption>> {
  return api<Paginated<HonorMemberOption>>('/admin/members', {
    query: { q: q.trim() || undefined, status: 'active', limit },
  });
}

export interface AddHonorCandidateInput {
  userId: string;
  reason: string;
}

export interface HonorCandidateAdded {
  periodId: string;
  userId: string;
  name: string;
  dept: string;
  reason: string;
  baseVotes: number;
  status: HonorCandidateStatus;
  createdAt: string;
}

export function addHonorCandidate(
  periodId: string,
  input: AddHonorCandidateInput,
): Promise<HonorCandidateAdded> {
  return api<HonorCandidateAdded>(
    `/admin/honor/periods/${encodeURIComponent(periodId)}/candidates`,
    { method: 'POST', body: input },
  );
}

export interface HonorCandidateWithdrawn {
  periodId: string;
  userId: string;
  status: HonorCandidateStatus;
  withdrawnVoteCount: number;
  totalVotes: number;
  withdrawnAt: string | null;
}

export function withdrawHonorCandidate(
  periodId: string,
  userId: string,
  reason = '管理员移除候选人',
): Promise<HonorCandidateWithdrawn> {
  return api<HonorCandidateWithdrawn>(
    `/admin/honor/periods/${encodeURIComponent(periodId)}/candidates/${encodeURIComponent(userId)}`,
    { method: 'DELETE', body: { reason, confirm: true } },
  );
}
