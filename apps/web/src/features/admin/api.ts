import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type AdminRange = '7d';
export type AdminTabKey = 'overview' | 'review' | 'home' | 'care' | 'honor' | 'members' | 'logs';

export type AdminMemberRole = 'employee' | 'reviewer' | 'admin' | 'ceo';
export type AssignableRole = 'employee' | 'reviewer' | 'admin';
export type AdminMemberRoleFilter = 'all' | AdminMemberRole;
export type AdminMemberStatus = 'active' | 'disabled';
export type AdminMemberStatusFilter = AdminMemberStatus | 'all';

export interface AdminMetrics {
  generatedAt: string;
  rangeDays: number;
  kpis: {
    members: number;
    newPosts: number;
    pendingReviews: number;
    interactions: number;
  };
  todos: Array<{
    key: string;
    count: number;
    title: string;
    desc: string;
    link: string;
    severity: string;
  }>;
  policies: Array<{
    key: string;
    label: string;
    value: string;
    status: string;
    updatedAt: string | null;
  }>;
  recentActions: Array<{
    id: string;
    actorName: string;
    action: string;
    targetType: string | null;
    targetId: string | null;
    targetLabel: string | null;
    createdAt: string;
  }>;
}

export interface AdminStatsTab {
  key: string;
  owned: boolean;
  owner: string;
  count: number | null;
  data: string;
  note?: string;
}

export interface AdminStats {
  generatedAt: string;
  tabs: AdminStatsTab[];
  settingsKeys: number;
}

export interface AdminReviewsSummary {
  ownedBy: string;
  note: string;
  statusCounts: Record<string, number>;
  targetCounts: Record<string, Record<string, number>>;
  pending: Array<{
    targetType: string;
    targetId: string;
    submittedBy: string;
    submittedAt: string;
  }>;
}

export interface AdminSettingKey {
  key: string;
  label: string;
  sensitiveFields: string[];
}

export interface AdminSettingKeysResponse {
  items: AdminSettingKey[];
}

export interface AdminCareStats {
  dinner: number;
  taxi: number;
  night: number;
}

export interface AdminSetting {
  key: string;
  version: number;
  status: 'published';
  value: unknown;
  updatedBy: { id: string; name: string } | null;
  updatedAt: string | null;
  publishedAt: string | null;
  sensitiveFields: string[];
  draft: null;
  /** 仅 key=care 时由后端附加：本月关怀包领取数。 */
  careStats?: AdminCareStats | null;
}

export interface AdminSettingDiffEntry {
  field: string;
  before: unknown;
  after: unknown;
}

export interface AdminSettingUpdateResult extends AdminSetting {
  diff: AdminSettingDiffEntry[];
  changeSummary: string | null;
}

export interface AdminMember {
  id: string;
  name: string;
  deptId: string | null;
  dept: string | null;
  title: string | null;
  role: AdminMemberRole;
  status: string;
  avatarUrl: string | null;
  /** 当前接口未返回最近登录时间，保留可选字段以便后端补齐。 */
  lastLogin?: string | null;
}

export interface AdminMemberPage extends Paginated<AdminMember> {
  roleCounts?: Record<string, number>;
}

export interface AdminMemberQuery {
  q?: string;
  deptId?: string;
  role?: AdminMemberRoleFilter;
  status?: AdminMemberStatusFilter;
  cursor?: string;
  limit?: number;
}

export interface ChangeRolePayload {
  role: AssignableRole;
  reason: string;
  confirm: boolean;
  approvalId?: string | null;
}

export interface ChangeRoleResult {
  id: string;
  name: string;
  beforeRole: AdminMemberRole;
  role: AdminMemberRole;
  status: string;
  changedBy: { id: string; name: string } | null;
  changedAt: string | null;
  approval: unknown;
}

export interface ChangeMemberStatusPayload {
  status: AdminMemberStatus;
  reason: string;
  confirm: boolean;
}

export interface ChangeMemberStatusResult {
  id: string;
  name: string;
  status: string;
  changedBy: { id: string; name: string } | null;
  changedAt: string | null;
  changed: boolean;
}

export interface AdminRoleInfo {
  code: AdminMemberRole;
  name: string;
  permissions: string[];
  userCount: number;
}

export interface AdminRoleMatrixRow {
  capability: string;
  employee: boolean;
  reviewer: boolean;
  admin: boolean;
  ceo: boolean;
}

export interface AdminRolesResponse {
  roles: AdminRoleInfo[];
  matrix: AdminRoleMatrixRow[];
  readOnly: boolean;
  source: string;
}

export interface AdminAuditLog {
  id: string;
  actor: { id: string; name: string } | null;
  action: string;
  targetType: string | null;
  targetId: string | null;
  targetLabel: string | null;
  before: unknown;
  after: unknown;
  ip: string | null;
  ua: string | null;
  requestId: string | null;
  createdAt: string;
}

export interface AdminAuditLogPage extends Paginated<AdminAuditLog> {
  archivedBefore: string;
}

export interface AdminAuditLogQuery {
  actorId?: string;
  action?: string;
  targetType?: string;
  targetId?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

// ------------------------------------------------------------------ 概览

export function fetchAdminMetrics(range: AdminRange = '7d'): Promise<AdminMetrics> {
  return api<AdminMetrics>('/admin/metrics', { query: { range } });
}

export function fetchAdminStats(): Promise<AdminStats> {
  return api<AdminStats>('/admin/stats');
}

export function fetchAdminReviewsSummary(): Promise<AdminReviewsSummary> {
  return api<AdminReviewsSummary>('/admin/reviews/summary');
}

// ---------------------------------------------------------------- 运营配置

export function fetchAdminSettingKeys(): Promise<AdminSettingKeysResponse> {
  return api<AdminSettingKeysResponse>('/admin/settings/keys');
}

export function fetchAdminSetting(key: string): Promise<AdminSetting> {
  return api<AdminSetting>('/admin/settings', { query: { key } });
}

export function updateAdminSetting(
  key: string,
  payload: { value: unknown; baseVersion?: number; changeSummary?: string },
): Promise<AdminSettingUpdateResult> {
  return api<AdminSettingUpdateResult>('/admin/settings', {
    method: 'PATCH',
    query: { key },
    body: payload,
  });
}

// ------------------------------------------------------------------- 成员

export function fetchAdminMembers(query: AdminMemberQuery = {}): Promise<AdminMemberPage> {
  return api<AdminMemberPage>('/admin/members', { query: { ...query } });
}

export function changeAdminMemberRole(
  id: string,
  payload: ChangeRolePayload,
): Promise<ChangeRoleResult> {
  return api<ChangeRoleResult>(`/admin/members/${encodeURIComponent(id)}/role`, {
    method: 'PATCH',
    body: payload,
  });
}

export function changeAdminMemberStatus(
  id: string,
  payload: ChangeMemberStatusPayload,
): Promise<ChangeMemberStatusResult> {
  return api<ChangeMemberStatusResult>(`/admin/members/${encodeURIComponent(id)}/status`, {
    method: 'PATCH',
    body: payload,
  });
}

// ------------------------------------------------------------------- 角色

export function fetchAdminRoles(): Promise<AdminRolesResponse> {
  return api<AdminRolesResponse>('/admin/roles');
}

// ---------------------------------------------------------------- 审核队列

export type AdminReviewTargetType = 'forum_post' | 'qa_question' | 'kbar_post' | 'kbar_apply';
export type AdminReviewQueueStatus = 'pending' | 'approved' | 'rejected' | 'draft';
export type AdminReviewStatusFilter = AdminReviewQueueStatus | 'all';

export interface AdminReviewAuthor {
  id: string;
  name: string;
  dept: string | null;
  avatarUrl: string | null;
}

export interface AdminReviewItem {
  id: string;
  targetType: AdminReviewTargetType;
  targetId: string;
  targetStatus: string;
  title: string;
  excerpt: string;
  author: AdminReviewAuthor | null;
  board: string | null;
  submittedAt: string;
  slaDueAt?: string;
  overdue?: boolean;
  status: AdminReviewQueueStatus;
  reason: string | null;
  reviewer: AdminReviewAuthor | null;
  version: number;
}

export interface AdminReviewStatusCounts {
  pending: number;
  approved: number;
  rejected: number;
  drafts: number;
}

export interface AdminReviewListResponse extends Paginated<AdminReviewItem> {
  statusCounts?: AdminReviewStatusCounts;
}

export interface AdminReviewDecisionResult {
  reviewId: string;
  targetType: AdminReviewTargetType;
  targetId: string;
  reviewStatus: 'approved' | 'rejected';
  targetStatus: string;
  reason?: string;
  reviewerId: string;
  decidedAt: string;
  version: number;
}

export interface AdminReviewListQuery {
  status?: AdminReviewStatusFilter;
  targetType?: 'all' | AdminReviewTargetType;
  mine?: boolean;
  cursor?: string;
  limit?: number;
}

export function fetchAdminReviews(
  query: AdminReviewListQuery = {},
): Promise<AdminReviewListResponse> {
  return api<AdminReviewListResponse>('/admin/reviews', {
    query: {
      status: query.status,
      targetType: query.targetType,
      mine: query.mine,
      cursor: query.cursor,
      limit: query.limit,
    },
  });
}

export function passAdminReview(
  id: string,
  note?: string,
): Promise<AdminReviewDecisionResult> {
  return api<AdminReviewDecisionResult>(`/admin/reviews/${encodeURIComponent(id)}/pass`, {
    method: 'POST',
    body: note ? { note } : {},
  });
}

export function rejectAdminReview(
  id: string,
  reason: string,
): Promise<AdminReviewDecisionResult> {
  return api<AdminReviewDecisionResult>(`/admin/reviews/${encodeURIComponent(id)}/reject`, {
    method: 'POST',
    body: { reason },
  });
}

/** 草稿删除复用论坛帖子软删接口（仅 forum_post 草稿可用）。 */
export function deleteAdminDraft(postId: string): Promise<void> {
  return api<void>(`/forum/posts/${encodeURIComponent(postId)}`, { method: 'DELETE' });
}

// ------------------------------------------------------------ 荣誉评选（15）

export type AdminHonorPeriodStatus = 'draft' | 'open' | 'closed' | 'published';

export interface AdminHonorPeriodSummary {
  id: string;
  code: string;
  label: string;
  title: string;
  status: AdminHonorPeriodStatus;
  deadline: string | null;
  candidateCount: number;
  totalVotes: number;
  resultsPublished: boolean;
  publishedAt: string | null;
  myVote: unknown;
  canVote: boolean;
}

export interface AdminHonorCandidate {
  userId: string;
  name: string;
  dept: string;
  title: string;
  avatarUrl: string | null;
  reason: string;
  voteCount: number;
  votePercent: number;
  votedByMe: boolean;
  status: string;
  nominationDept: string;
  tags: string[];
}

export interface AdminHonorPeriodDetail {
  period: {
    id: string;
    code: string;
    label: string;
    title: string;
    description: string;
    rules: string;
    status: AdminHonorPeriodStatus;
    deadline: string | null;
    openedAt: string | null;
    closedAt: string | null;
    publishedAt: string | null;
    candidateCount: number;
    totalVotes: number;
  };
  candidates: AdminHonorCandidate[];
  myVote: unknown;
  eligibility: { eligible: boolean; reason: string };
  permissions: { canVote: boolean; canManage: boolean };
  serverTime: string;
}

export type AdminHonorPeriodPage = Paginated<AdminHonorPeriodSummary>;

export function fetchAdminHonorPeriods(
  params: { status?: 'all' | 'open' | 'closed' | 'published'; includeDraft?: boolean; limit?: number } = {},
): Promise<AdminHonorPeriodPage> {
  return api<AdminHonorPeriodPage>('/honor/periods', {
    query: { status: params.status ?? 'all', includeDraft: params.includeDraft ?? true, limit: params.limit ?? 50 },
  });
}

export function fetchAdminHonorPeriod(code: string): Promise<AdminHonorPeriodDetail> {
  return api<AdminHonorPeriodDetail>(`/honor/${encodeURIComponent(code)}`);
}

export function addAdminHonorCandidate(
  periodId: string,
  payload: { userId: string; reason: string },
): Promise<unknown> {
  return api<unknown>(`/admin/honor/periods/${encodeURIComponent(periodId)}/candidates`, {
    method: 'POST',
    body: payload,
  });
}

export function withdrawAdminHonorCandidate(
  periodId: string,
  userId: string,
  reason = '管理员移除候选人',
): Promise<unknown> {
  return api<unknown>(
    `/admin/honor/periods/${encodeURIComponent(periodId)}/candidates/${encodeURIComponent(userId)}`,
    { method: 'DELETE', body: { reason, confirm: true } },
  );
}

// ---------------------------------------------------------------- 审计日志

export function fetchAdminAuditLogs(query: AdminAuditLogQuery = {}): Promise<AdminAuditLogPage> {
  return api<AdminAuditLogPage>('/admin/audit-logs', { query: { ...query } });
}
