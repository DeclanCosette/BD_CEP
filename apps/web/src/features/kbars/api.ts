import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';
import type {
  CeoMessage,
  CeoMessageCreateResult,
  CeoMessagePage,
  CreatePostResult,
  JoinResult,
  KbarApplication,
  KbarApplicationPage,
  KbarDetail,
  KbarListItem,
  KbarMember,
  KbarPost,
  LikeResult,
} from './types';

// ---------------- K 吧 ----------------

export function fetchKbars(params: {
  joined?: boolean;
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<Paginated<KbarListItem>> {
  return api<Paginated<KbarListItem>>('/kbars', {
    query: {
      joined: params.joined ? 'true' : undefined,
      q: params.q,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function fetchKbar(id: string): Promise<KbarDetail> {
  return api<KbarDetail>(`/kbars/${id}`);
}

export function applyKbar(body: { name: string; description: string; reason: string }): Promise<KbarApplication> {
  return api<KbarApplication>('/kbars/applications', { method: 'POST', body });
}

export function fetchMyApplications(): Promise<KbarApplicationPage> {
  return api<KbarApplicationPage>('/kbars/applications/mine');
}

export function deleteKbar(id: string): Promise<void> {
  return api<void>(`/kbars/${id}`, { method: 'DELETE' });
}

export function joinKbar(id: string): Promise<JoinResult> {
  return api<JoinResult>(`/kbars/${id}/join`, { method: 'POST' });
}

export function leaveKbar(id: string): Promise<void> {
  return api<void>(`/kbars/${id}/join`, { method: 'DELETE' });
}

export function fetchPosts(
  kbarId: string,
  params: { status?: string; cursor?: string; limit?: number } = {},
): Promise<Paginated<KbarPost>> {
  return api<Paginated<KbarPost>>(`/kbars/${kbarId}/posts`, {
    query: { status: params.status, cursor: params.cursor, limit: params.limit },
  });
}

export function createPost(kbarId: string, body: string): Promise<CreatePostResult> {
  return api<CreatePostResult>(`/kbars/${kbarId}/posts`, { method: 'POST', body: { body } });
}

export function likePost(postId: string, liked: boolean): Promise<LikeResult> {
  return api<LikeResult>(`/kbars/posts/${postId}/like`, { method: 'POST', body: { liked } });
}

export function deletePost(postId: string, reason?: string): Promise<void> {
  return api<void>(`/kbars/posts/${postId}`, { method: 'DELETE', query: { reason } });
}

export function pinPost(kbarId: string, postId: string, pinned: boolean): Promise<{ pinned: boolean }> {
  return api<{ pinned: boolean }>(`/kbars/${kbarId}/posts/${postId}/pin`, {
    method: 'PATCH',
    body: { pinned },
  });
}

export function patchPostStatus(
  kbarId: string,
  postId: string,
  status: 'hidden' | 'published',
  reason?: string,
): Promise<{ status: string }> {
  return api<{ status: string }>(`/kbars/${kbarId}/posts/${postId}`, {
    method: 'PATCH',
    body: { status, reason },
  });
}

export function fetchMembers(
  kbarId: string,
  params: { cursor?: string; limit?: number } = {},
): Promise<Paginated<KbarMember>> {
  return api<Paginated<KbarMember>>(`/kbars/${kbarId}/members`, {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

export function patchMember(
  kbarId: string,
  userId: string,
  body: { role?: 'owner'; removed?: boolean },
): Promise<{ userId: string; role: string; removed: boolean; memberCount: number }> {
  return api(`/kbars/${kbarId}/members/${userId}`, { method: 'PATCH', body });
}

// ---------------- 雷总在线 ----------------

export function fetchCeoMessages(params: {
  status?: string;
  sort?: string;
  cursor?: string;
  limit?: number;
}): Promise<CeoMessagePage> {
  return api<CeoMessagePage>('/ceo/messages', {
    query: { status: params.status, sort: params.sort, cursor: params.cursor, limit: params.limit },
  });
}

export function createCeoMessage(body: string): Promise<CeoMessageCreateResult> {
  return api<CeoMessageCreateResult>('/ceo/messages', { method: 'POST', body: { body } });
}

export function likeCeoMessage(id: string, liked: boolean): Promise<LikeResult> {
  return api<LikeResult>(`/ceo/messages/${id}/like`, { method: 'POST', body: { liked } });
}

export function replyCeoMessage(id: string, body: string): Promise<{ replyId: string }> {
  return api<{ replyId: string }>(`/ceo/messages/${id}/reply`, { method: 'POST', body: { body } });
}

export function updateCeoReply(id: string, body: string, editReason?: string): Promise<{ replyId: string }> {
  return api<{ replyId: string }>(`/ceo/messages/${id}/reply`, {
    method: 'PATCH',
    body: { body, editReason },
  });
}

export function patchCeoMessage(
  id: string,
  hidden: boolean,
  reason?: string,
): Promise<{ status: string }> {
  return api<{ status: string }>(`/ceo/messages/${id}`, { method: 'PATCH', body: { hidden, reason } });
}

export function pinCeoMessage(id: string, pinned: boolean): Promise<{ pinned: boolean }> {
  return api<{ pinned: boolean }>(`/ceo/messages/${id}/pin`, { method: 'PATCH', body: { pinned } });
}

export type { CeoMessage };
