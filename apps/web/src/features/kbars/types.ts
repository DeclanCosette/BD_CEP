export type KbarMemberRole = 'member' | 'owner';
export type KbarPostStatus = 'published' | 'pending' | 'hidden' | 'deleted';
export type CeoMessageStatus = 'pending' | 'replied' | 'hidden';
export type KbarApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface KbarAuthor {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

export interface KbarLatestPost {
  id: string;
  excerpt: string;
  authorName: string;
  createdAt: string;
}

export interface KbarListItem {
  id: string;
  name: string;
  icon: string;
  description: string;
  memberCount: number;
  owner: { id: string; name: string };
  joined: boolean;
  myRole: KbarMemberRole | null;
  latestPost: KbarLatestPost | null;
  latestPostVisible: boolean;
}

export interface KbarDetail {
  id: string;
  name: string;
  icon: string;
  description: string;
  memberCount: number;
  postCount: number;
  owner: { id: string; name: string };
  joined: boolean;
  myRole: KbarMemberRole | null;
  canPost: boolean;
  canModerate: boolean;
  createdAt: string;
}

export interface KbarApplication {
  id: string;
  name: string;
  description: string;
  reason: string;
  status: KbarApplicationStatus;
  reviewReason: string | null;
  kbarId: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface KbarApplicationPage {
  items: KbarApplication[];
  nextCursor: string | null;
}

export interface KbarPost {
  id: string;
  kbarId: string;
  author: KbarAuthor;
  body: string;
  likeCount: number;
  likedByMe: boolean;
  pinned: boolean;
  status: KbarPostStatus;
  createdAt: string;
  updatedAt: string;
}

export interface KbarMember {
  id: string;
  name: string;
  avatarUrl: string | null;
  dept: string;
  joinedAt: string;
  role: KbarMemberRole;
}

export interface JoinResult {
  kbarId: string;
  joined: boolean;
  role: KbarMemberRole;
  memberCount: number;
  joinedAt: string;
}

export interface LikeResult {
  postId?: string;
  messageId?: string;
  liked: boolean;
  likeCount: number;
}

export interface CreatePostResult {
  id: string;
  kbarId: string;
  status: KbarPostStatus;
  reviewId: string | null;
  createdAt: string;
}

export interface CeoSummary {
  total: number;
  replied: number;
  pending: number;
  replyRate: number;
  onlineSchedule: string;
  nextOnlineAt: string | null;
  signature: string;
  latestPendingAt?: string | null;
}

export interface CeoReply {
  id: string;
  body: string;
  author: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  edited: boolean;
}

export interface CeoMessage {
  id: string;
  author: KbarAuthor;
  dept: string;
  body: string;
  likeCount: number;
  likedByMe: boolean;
  status: CeoMessageStatus;
  pinned: boolean;
  createdAt: string;
  waitingDays: number | null;
  reply: CeoReply | null;
}

export interface CeoMessagePage {
  items: CeoMessage[];
  nextCursor: string | null;
  total?: number;
  summary: CeoSummary;
}

export interface CeoMessageCreateResult {
  id: string;
  status: CeoMessageStatus;
  dept: string;
  guidance: string | null;
  createdAt: string;
}
