import { api } from '@/api/client';

export type ResourceKind = 'give' | 'borrow' | 'swap';
export type ResourceStatus = 'available' | 'reserved' | 'completed' | 'offline';
export type ResourceRequestStatus = 'pending' | 'accepted' | 'rejected' | 'cancelled';

export interface ResourceOwner {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  department: string;
}

export interface ResourceMedia {
  id: string;
  url: string;
  alt: string;
}

export interface ResourceItem {
  id: string;
  title: string;
  kind: ResourceKind;
  description: string;
  want: string | null;
  status: ResourceStatus;
  media: ResourceMedia | null;
  owner: ResourceOwner;
  requestCount: number;
  myRequestStatus: ResourceRequestStatus | null;
  waitlistCount: number;
  myWaitlistPosition: number | null;
  isMine: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface ResourceRequestItem {
  id: string;
  resourceId: string;
  requester: ResourceOwner;
  requestType: 'apply';
  waitlistPosition: number | null;
  status: ResourceRequestStatus;
  message: string | null;
  ownerConfirmedAt: string | null;
  requesterConfirmedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface ResourceViewer {
  isOwner: boolean;
  canRequest: boolean;
  canWaitlist: boolean;
  canManage: boolean;
  myRequestId: string | null;
  myWaitlistPosition: number | null;
  canComplete?: boolean;
}

export interface MyRequestBrief {
  id: string;
  status: ResourceRequestStatus;
  message: string | null;
  ownerConfirmedAt: string | null;
  requesterConfirmedAt: string | null;
  createdAt: string;
}

export interface ResourceDetail {
  id: string;
  title: string;
  kind: ResourceKind;
  description: string;
  want: string | null;
  status: ResourceStatus;
  media: ResourceMedia | null;
  owner: ResourceOwner;
  viewer: ResourceViewer;
  waitlistCount: number;
  requestCount: number;
  myRequestStatus: ResourceRequestStatus | null;
  myRequest: MyRequestBrief | null;
  requests: ResourceRequestItem[];
  createdAt: string;
  completedAt: string | null;
}

export interface MyResourceItem {
  id: string;
  title: string;
  kind: ResourceKind;
  description: string;
  status: ResourceStatus;
  media: ResourceMedia | null;
  requestCount: number;
  pendingCount: number;
  acceptedRequestId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export interface MyRequestItem {
  id: string;
  resourceId: string;
  resource: {
    id: string;
    title: string;
    kind: ResourceKind;
    status: ResourceStatus;
    media: ResourceMedia | null;
    owner: ResourceOwner | null;
  } | null;
  requestType: 'apply';
  status: ResourceRequestStatus;
  message: string | null;
  ownerConfirmedAt: string | null;
  requesterConfirmedAt: string | null;
  decidedAt: string | null;
  createdAt: string;
}

export interface PageResult<T> {
  items: T[];
  nextCursor: string | null;
  total?: number;
}

export interface ResourceListParams {
  kind?: string;
  status?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export interface ResourceCreateInput {
  title: string;
  kind: ResourceKind;
  description: string;
  want?: string | null;
  mediaId?: string | null;
}

export interface ResourceUpdateInput extends Partial<ResourceCreateInput> {}

export function fetchResources(params: ResourceListParams = {}): Promise<PageResult<ResourceItem>> {
  return api<PageResult<ResourceItem>>('/resources', {
    query: {
      kind: params.kind,
      status: params.status,
      q: params.q,
      cursor: params.cursor,
      limit: params.limit ?? 20,
    },
  });
}

export function fetchMine(params: { status?: string; cursor?: string; limit?: number } = {}): Promise<
  PageResult<MyResourceItem>
> {
  return api<PageResult<MyResourceItem>>('/resources/mine', {
    query: { status: params.status, cursor: params.cursor, limit: params.limit ?? 20 },
  });
}

export function fetchMyRequests(
  params: { status?: string; cursor?: string; limit?: number } = {},
): Promise<PageResult<MyRequestItem>> {
  return api<PageResult<MyRequestItem>>('/resources/requests/mine', {
    query: { status: params.status, cursor: params.cursor, limit: params.limit ?? 20 },
  });
}

export function fetchResource(id: string): Promise<ResourceDetail> {
  return api<ResourceDetail>(`/resources/${id}`);
}

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function createResource(input: ResourceCreateInput) {
  return api<{ id: string }>('/resources', {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function updateResource(id: string, input: ResourceUpdateInput) {
  return api<{ id: string }>(`/resources/${id}`, {
    method: 'PATCH',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function requestResource(id: string, input: { type?: 'apply'; message?: string }) {
  return api<{ id: string; status: ResourceRequestStatus }>(`/resources/${id}/request`, {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function confirmResource(
  id: string,
  input: { requestId: string; action: 'accept' | 'reject' | 'handover' | 'complete' | 'cancel'; note?: string },
) {
  return api<{ resourceStatus: ResourceStatus; completed: boolean }>(`/resources/${id}/confirm`, {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function offlineResource(id: string) {
  return api<void>(`/resources/${id}`, {
    method: 'DELETE',
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}
