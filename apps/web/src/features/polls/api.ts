import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type PollStatus = 'draft' | 'open' | 'closed' | 'cancelled';
export type PollKind = 'poll' | 'survey';
export type ResultVisibility = 'hidden' | 'visible' | 'closed' | 'preview';

export interface PollAuthor {
  id: string;
  name: string;
  dept: string | null;
}

export interface PollPermissions {
  canVote: boolean;
  canRevote: boolean;
  canManage: boolean;
  canClose: boolean;
  canSeeResults: boolean;
}

export interface PollOption {
  id: string;
  text: string;
  sort: number;
  voteCount: number | null;
  votePercent: number | null;
  selected?: boolean;
}

export interface PollSummary {
  id: string;
  title: string;
  status: PollStatus;
  kind: PollKind;
  multi: boolean;
  anonymous: boolean;
  allowRevote: boolean;
  endAt: string;
  closedAt: string | null;
  author: PollAuthor;
  optionCount: number;
  hasVoted: boolean;
  myOptionIds: string[];
  /** 未投票且未截止时为 null，防跟票。 */
  totalVotes: number | null;
  participantCount: number | null;
  resultVisibility: ResultVisibility;
  options?: PollOption[];
  permissions: PollPermissions;
  createdAt?: string;
}

export interface PollDetail extends Omit<PollSummary, 'options'> {
  description: string | null;
  /** 多选上限；服务端未返回时按选项数处理。 */
  maxChoices?: number | null;
  createdAt: string;
  updatedAt?: string;
  options: PollOption[];
}

export interface PollMyVote {
  optionIds: string[];
  votedAt: string;
  updatedAt: string;
}

export interface PollDetailResponse {
  poll: PollDetail;
  myVote: PollMyVote | null;
  serverTime: string;
}

export interface PollListResponse extends Paginated<PollSummary> {
  serverTime?: string;
}

export interface VoteResponse {
  pollId: string;
  optionIds: string[];
  changed: boolean;
  previousOptionIds: string[];
  totalVotes: number;
  participantCount: number;
  options: Array<{ optionId: string; voteCount: number; votePercent: number }>;
  votedAt: string;
  updatedAt: string;
  resultVisibility: ResultVisibility;
}

export interface CreatePollInput {
  title: string;
  description?: string;
  options: string[];
  multi?: boolean;
  endAt: string;
  allowRevote?: boolean;
  publish?: boolean;
  kind?: PollKind;
}

export interface UpdatePollInput {
  title?: string;
  description?: string | null;
  endAt?: string;
  options?: string[];
  allowRevote?: boolean;
  status?: 'open' | 'cancelled';
  reason?: string;
  confirm?: boolean;
}

export interface CreatePollResponse {
  id: string;
  title: string;
  status: PollStatus;
  kind: PollKind;
  multi: boolean;
  endAt: string;
  closedAt: string | null;
  authorId: string;
  options: Array<{ id: string; text: string; sort: number; voteCount: number }>;
  createdAt: string;
  updatedAt: string;
}

export interface UpdatePollResponse {
  id: string;
  status: PollStatus;
  title: string;
  endAt: string;
  optionCount: number;
  updatedAt: string;
}

export interface ClosePollResponse {
  id: string;
  status: PollStatus;
  closedAt: string;
  totalVotes: number;
  participantCount: number;
  notifiedUserCount: number;
}

export interface PollListParams {
  status?: 'all' | 'open' | 'closed';
  mine?: boolean;
  kind?: PollKind;
  cursor?: string;
  limit?: number;
}

function newIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `poll-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function listPolls(params: PollListParams = {}): Promise<PollListResponse> {
  return api<PollListResponse>('/polls', {
    query: {
      status: params.status ?? 'all',
      mine: params.mine ? true : undefined,
      kind: params.kind,
      cursor: params.cursor,
      limit: params.limit ?? 20,
    },
  });
}

/**
 * 「我的投票」：后端无独立 my-votes 端点，按契约使用 `GET /polls?mine=1`
 * 返回本人发起（含 draft）的投票。
 */
export function listMyPolls(params: { cursor?: string; limit?: number } = {}): Promise<PollListResponse> {
  return listPolls({ mine: true, status: 'all', cursor: params.cursor, limit: params.limit });
}

export function getPoll(id: string): Promise<PollDetailResponse> {
  return api<PollDetailResponse>(`/polls/${id}`);
}

export function castVote(id: string, optionIds: string[], source: 'web' | 'wecom' = 'web'): Promise<VoteResponse> {
  return api<VoteResponse>(`/polls/${id}/votes`, {
    method: 'POST',
    body: { optionIds, source },
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  });
}

export function revokeVote(id: string): Promise<void> {
  return api<void>(`/polls/${id}/votes`, {
    method: 'DELETE',
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  });
}

export function createPoll(input: CreatePollInput): Promise<CreatePollResponse> {
  return api<CreatePollResponse>('/polls', {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  });
}

export function updatePoll(id: string, input: UpdatePollInput): Promise<UpdatePollResponse> {
  return api<UpdatePollResponse>(`/polls/${id}`, {
    method: 'PATCH',
    body: input,
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  });
}

/** 草稿发布：`PATCH /polls/{id}` + `status=open`。 */
export function publishPoll(id: string): Promise<UpdatePollResponse> {
  return updatePoll(id, { status: 'open' });
}

/** 管理员提前锁票。 */
export function closePoll(id: string, reason: string): Promise<ClosePollResponse> {
  return api<ClosePollResponse>(`/polls/${id}/close`, {
    method: 'POST',
    body: { reason, confirm: true },
    headers: { 'Idempotency-Key': newIdempotencyKey() },
  });
}
