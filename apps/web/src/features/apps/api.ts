import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type AppStatus = 'mounted' | 'available' | 'planned' | 'offline';
export type AppMountType = 'internal' | 'iframe' | 'external';
export type AppScopeType = 'all' | 'department' | 'role' | 'user' | 'user_group';

export interface AppItem {
  id: string;
  slug: string;
  name: string;
  type: string;
  description: string;
  status: AppStatus;
  mountType: AppMountType;
  iconUrl: string | null;
  meta: string;
  entryUrl: string | null;
  canEnter: boolean;
  offlineNotice: string | null;
}

export interface AppGrant {
  id?: string;
  scopeType: AppScopeType;
  scopeId: string;
}

export interface AppAdminItem extends AppItem {
  sort: number;
  replacementAppId: string | null;
  grants: Array<{ id: string; scopeType: AppScopeType; scopeId: string }>;
  owner: { id: string; displayName: string } | null;
  createdAt: string;
  updatedAt: string;
  etag: string;
}

export interface AppListResponse extends Paginated<AppItem> {
  mountedCount: number;
  types: string[];
}

export interface AppDetail extends AppItem {
  sort?: number;
  owner?: { id: string; displayName: string } | null;
  grants?: Array<{ id: string; scopeType: AppScopeType; scopeId: string }>;
  createdAt?: string;
  updatedAt?: string;
  etag?: string;
}

export interface GrantOptions {
  roles: Array<{ value: string; label: string }>;
  departments: Array<{ id: string; name: string }>;
  scopeTypes: Array<{ value: string; label: string }>;
}

export interface AppFormPayload {
  name: string;
  type: string;
  description: string;
  status: AppStatus;
  mountType: AppMountType;
  entryUrl: string | null;
  meta: string | null;
  iconUrl?: string | null;
  slug?: string;
  sort?: number;
  offlineNotice?: string | null;
  replacementAppId?: string | null;
  grants: Array<{ scopeType: AppScopeType; scopeId: string }>;
}

function writeHeaders(): Record<string, string> {
  return { 'Idempotency-Key': crypto.randomUUID() };
}

export function fetchApps(
  type: string | null,
  cursor?: string,
): Promise<AppListResponse> {
  return api<AppListResponse>('/apps', {
    query: {
      type: type ?? undefined,
      cursor,
      limit: 20,
    },
  });
}

export function fetchAppDetail(id: string): Promise<AppDetail> {
  return api<AppDetail>(`/apps/${encodeURIComponent(id)}`);
}

export function fetchAdminApps(cursor?: string): Promise<Paginated<AppAdminItem>> {
  return api<Paginated<AppAdminItem>>('/admin/apps', { query: { cursor, limit: 50 } });
}

export function fetchGrantOptions(): Promise<GrantOptions> {
  return api<GrantOptions>('/admin/apps/grant-options');
}

export function createApp(payload: AppFormPayload): Promise<AppAdminItem> {
  return api<AppAdminItem>('/admin/apps', {
    method: 'POST',
    body: payload,
    headers: writeHeaders(),
  });
}

export function updateApp(id: string, payload: Partial<AppFormPayload>, etag?: string): Promise<AppAdminItem> {
  const headers = writeHeaders();
  if (etag) headers['If-Match'] = etag;
  return api<AppAdminItem>(`/admin/apps/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: payload,
    headers,
  });
}

export const STATUS_LABELS: Record<AppStatus, string> = {
  mounted: '已搭载',
  available: '可搭载',
  planned: '计划中',
  offline: '已下线',
};

export const MOUNT_LABELS: Record<AppMountType, string> = {
  internal: '站内页面',
  iframe: '内嵌页面',
  external: '外部链接',
};

export const SCOPE_LABELS: Record<AppScopeType, string> = {
  all: '全员',
  department: '部门',
  role: '角色',
  user: '指定用户',
  user_group: '人群包',
};
