import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

/** 板块枚举与后端 FORUM_BOARDS 保持一致；后端不提供 /forum/boards，前端本地维护。 */
export const FORUM_BOARDS = ['chat', 'help', 'share', 'carpool', 'activity'] as const;
export type ForumBoard = (typeof FORUM_BOARDS)[number];

export const BOARD_LABELS: Record<ForumBoard, string> = {
  chat: '闲聊',
  help: '求助',
  share: '分享',
  carpool: '拼车',
  activity: '活动',
};

export const BOARD_OPTIONS: Array<{ value: ForumBoard; label: string }> = FORUM_BOARDS.map((value) => ({
  value,
  label: BOARD_LABELS[value],
}));

export type ForumPostStatus = 'draft' | 'pending' | 'published' | 'rejected' | 'archived';
export type ForumListStatus = 'published' | 'pending' | 'rejected' | 'draft' | 'all';

export interface ForumAuthor {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

export interface ForumPostListItem {
  id: string;
  board: ForumBoard;
  status: ForumPostStatus;
  pinned: boolean;
  title: string;
  excerpt: string;
  author: ForumAuthor;
  tags: string[];
  likeCount: number;
  commentCount: number;
  likedByMe: boolean;
  createdAt: string;
  publishedAt: string | null;
  rejectReason: string | null;
}

export interface ForumPostDetail extends ForumPostListItem {
  body: string;
  editedAt: string | null;
  updatedAt: string;
  reviewedAt: string | null;
  canEdit: boolean;
  canDelete: boolean;
  canModerate: boolean;
}

export interface ForumComment {
  id: string;
  postId: string;
  parentId: string | null;
  author: ForumAuthor;
  body: string;
  replyToName: string | null;
  deleted: boolean;
  createdAt: string;
}

export interface CreatedComment extends ForumComment {
  commentCount: number;
}

export type ForumListResponse = Paginated<ForumPostListItem>;
export type CommentListResponse = Paginated<ForumComment>;

export interface CreatePostInput {
  board: ForumBoard;
  title: string;
  body: string;
  tags?: string[];
  submit?: boolean;
  requestReview?: boolean;
}

export interface UpdatePostInput {
  title?: string;
  body?: string;
  tags?: string[];
  submit?: boolean;
}

export interface CreatePostResult {
  id: string;
  status: ForumPostStatus;
  board: ForumBoard;
  title: string;
  publishedAt: string | null;
  createdAt: string;
}

export interface UpdatePostResult {
  id: string;
  status: ForumPostStatus;
  title: string;
  editedAt: string | null;
  updatedAt: string;
}

export interface LikeResult {
  postId: string;
  liked: boolean;
  likeCount: number;
}

export interface PinResult {
  id: string;
  pinned: boolean;
  board: ForumBoard;
  updatedAt: string;
}

export type ReviewTargetType = 'forum_post' | 'qa_question' | 'kbar_post';
export type ReviewQueueStatus = 'pending' | 'approved' | 'rejected' | 'draft';
export type ReviewStatusFilter = 'pending' | 'approved' | 'rejected' | 'draft' | 'all';

export interface ReviewItem {
  id: string;
  targetType: ReviewTargetType;
  targetId: string;
  targetStatus: ForumPostStatus | string;
  title: string;
  excerpt: string;
  author: ForumAuthor;
  board: ForumBoard | null;
  submittedAt: string;
  slaDueAt: string;
  overdue: boolean;
  status: ReviewQueueStatus;
  reason: string | null;
  reviewer: ForumAuthor | null;
  version: number;
}

export interface ReviewStatusCounts {
  pending: number;
  approved: number;
  rejected: number;
  drafts: number;
}

export interface ReviewListResponse extends Paginated<ReviewItem> {
  statusCounts?: ReviewStatusCounts;
}

export interface ReviewDecisionResult {
  reviewId: string;
  targetType: ReviewTargetType;
  targetId: string;
  reviewStatus: 'approved' | 'rejected';
  targetStatus: string;
  reason?: string;
  reviewerId: string;
  decidedAt: string;
  version: number;
}

// ------------------------------------------------------------------- 帖子

export function listPosts(params: {
  board?: 'all' | ForumBoard;
  status?: ForumListStatus;
  mine?: boolean;
  tag?: string;
  cursor?: string;
  limit?: number;
}): Promise<ForumListResponse> {
  return api<ForumListResponse>('/forum/posts', {
    query: {
      board: params.board,
      status: params.status,
      mine: params.mine,
      tag: params.tag,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function getPost(id: string): Promise<ForumPostDetail> {
  return api<ForumPostDetail>(`/forum/posts/${id}`);
}

export function createPost(input: CreatePostInput): Promise<CreatePostResult> {
  return api<CreatePostResult>('/forum/posts', { method: 'POST', body: input });
}

export function updatePost(id: string, input: UpdatePostInput): Promise<UpdatePostResult> {
  return api<UpdatePostResult>(`/forum/posts/${id}`, { method: 'PATCH', body: input });
}

export function deletePost(id: string): Promise<void> {
  return api<void>(`/forum/posts/${id}`, { method: 'DELETE' });
}

export function setLike(id: string, liked: boolean): Promise<LikeResult> {
  return api<LikeResult>(`/forum/posts/${id}/like`, { method: 'POST', body: { liked } });
}

export function pinPost(id: string, pinned: boolean): Promise<PinResult> {
  return api<PinResult>(`/admin/forum/posts/${id}/pin`, { method: 'PATCH', body: { pinned } });
}

// ------------------------------------------------------------------- 评论

export function listComments(postId: string, cursor?: string, limit = 20): Promise<CommentListResponse> {
  return api<CommentListResponse>(`/forum/posts/${postId}/comments`, {
    query: { cursor, limit },
  });
}

export function createComment(
  postId: string,
  input: { body: string; parentId?: string | null },
): Promise<CreatedComment> {
  return api<CreatedComment>(`/forum/posts/${postId}/comments`, {
    method: 'POST',
    body: { body: input.body, parentId: input.parentId ?? undefined },
  });
}

export function deleteComment(commentId: string): Promise<void> {
  return api<void>(`/forum/comments/${commentId}`, { method: 'DELETE' });
}

// ------------------------------------------------------------------- 审核

export function listReviews(params: {
  status?: ReviewStatusFilter;
  targetType?: 'all' | ReviewTargetType;
  board?: 'all' | ForumBoard;
  mine?: boolean;
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<ReviewListResponse> {
  return api<ReviewListResponse>('/admin/reviews', {
    query: {
      status: params.status,
      targetType: params.targetType,
      board: params.board,
      mine: params.mine,
      q: params.q,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function passReview(id: string, note?: string): Promise<ReviewDecisionResult> {
  return api<ReviewDecisionResult>(`/admin/reviews/${id}/pass`, {
    method: 'POST',
    body: note ? { note } : {},
  });
}

export function rejectReview(id: string, reason: string): Promise<ReviewDecisionResult> {
  return api<ReviewDecisionResult>(`/admin/reviews/${id}/reject`, {
    method: 'POST',
    body: { reason },
  });
}
