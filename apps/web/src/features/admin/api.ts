import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type AdminRange = '7d';
export type AdminTabKey = 'overview' | 'review' | 'home' | 'care' | 'honor' | 'ai' | 'members' | 'logs';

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

// ---------------------------------------------------------------- 审计日志

export function fetchAdminAuditLogs(query: AdminAuditLogQuery = {}): Promise<AdminAuditLogPage> {
  return api<AdminAuditLogPage>('/admin/audit-logs', { query: { ...query } });
}
