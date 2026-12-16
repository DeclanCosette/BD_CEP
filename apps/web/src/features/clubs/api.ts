import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type ClubRole = 'member' | 'owner';
export type ActivityStatus = 'draft' | 'published' | 'ongoing' | 'ended' | 'cancelled';
export type SignupStatus = 'joined' | 'waitlist' | 'cancelled';
export type ActivityListFilter = 'upcoming' | 'past' | 'all' | 'draft';

export interface ClubOwner {
  id: string;
  displayName: string;
}

export interface ClubMemberBrief {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface ClubSummary {
  id: string;
  name: string;
  icon: string;
  description: string;
  memberCount: number;
  activityCount: number;
  viewerJoined: boolean;
  owner: ClubOwner;
  nextActivityAt: string | null;
  createdAt: string;
  /** 可选：后端若返回分类则展示，否则前端回退为「综合」。 */
  category?: string | null;
  members?: ClubMemberBrief[];
}

export interface ActivitySummary {
  id: string;
  clubId: string;
  title: string;
  status: ActivityStatus;
  startAt: string;
  endAt: string;
  place: string;
  quota: number;
  joinedCount: number;
  waitlistCount: number;
  rsvpDeadlineAt: string;
  waitlistEnabled: boolean;
  archivedAt: string | null;
  viewerSignupStatus: SignupStatus | null;
  waitlistPosition: number | null;
  canRsvp: boolean;
  rsvpDisabledReason: string | null;
}

export interface ClubDetail extends ClubSummary {
  viewerRole: ClubRole | null;
  canJoin: boolean;
  canManage: boolean;
  stats: { memberCount: number; activityCount: number; upcomingCount: number };
  upcomingActivities: ActivitySummary[];
  serverTime: string;
}

export interface ActivityDetail extends ActivitySummary {
  description: string;
  createdBy: { id: string; displayName: string };
  rosterPreview: {
    items: Array<{ userId: string; displayName: string; avatarUrl: string | null }>;
    total: number;
  };
  viewer: {
    signupId: string | null;
    status: SignupStatus | null;
    waitlistPosition: number | null;
    canCancel: boolean;
    cancelDisabledReason: string | null;
    checkinToken: string | null;
  };
  manager: {
    canEdit: boolean;
    canCancel: boolean;
    canArchive: boolean;
    canViewRoster: boolean;
    canExport: boolean;
    canCheckin: boolean;
    checkedInCount: number;
  } | null;
  version: number;
  cancelledReason: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ClubMemberResult {
  clubId: string;
  userId: string;
  role: ClubRole;
  memberCount: number;
  joinedAt: string;
  idempotentReplay: boolean;
}

export interface LeaveClubResult {
  clubId: string;
  userId: string;
  removed: boolean;
  memberCount: number;
}

export interface SignupResult {
  signupId: string;
  activityId: string;
  status: 'joined' | 'waitlist';
  waitlistPosition: number | null;
  joinedCount: number;
  waitlistCount: number;
  quota: number;
  rsvpDeadlineAt: string;
  signupAt: string;
  createdAt: string;
  idempotentReplay: boolean;
}

export interface CancelSignupResult {
  activityId: string;
  signupId: string;
  status: 'cancelled';
  joinedCount: number;
  waitlistCount: number;
  promoted: boolean;
  alreadyCancelled: boolean;
}

export interface CancelActivityResult {
  id: string;
  status: 'cancelled';
  cancelledAt: string | null;
  cancelledReason: string | null;
  affectedSignups: number;
  alreadyCancelled: boolean;
  version: number;
}

export interface CreateClubInput {
  name: string;
  icon?: string;
  description?: string;
}

export type UpdateClubInput = Partial<CreateClubInput>;

export interface CreateActivityInput {
  title: string;
  description?: string;
  startAt: string;
  endAt?: string;
  place: string;
  quota: number;
  waitlistEnabled?: boolean;
  rsvpDeadlineAt?: string | null;
  publish?: boolean;
}

export interface UpdateActivityInput {
  title?: string;
  description?: string;
  startAt?: string;
  endAt?: string;
  place?: string;
  quota?: number;
  waitlistEnabled?: boolean;
  rsvpDeadlineAt?: string | null;
  status?: 'published';
  rsvpClosed?: true;
}

export function listClubs(params: {
  joined?: 'all' | 'mine';
  q?: string;
  cursor?: string;
  limit?: number;
}): Promise<Paginated<ClubSummary>> {
  return api<Paginated<ClubSummary>>('/clubs', {
    query: {
      joined: params.joined,
      q: params.q,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function getClub(id: string): Promise<ClubDetail> {
  return api<ClubDetail>(`/clubs/${id}`);
}

export function createClub(input: CreateClubInput): Promise<ClubDetail> {
  return api<ClubDetail>('/clubs', { method: 'POST', body: input });
}

export function updateClub(id: string, input: UpdateClubInput): Promise<ClubDetail> {
  return api<ClubDetail>(`/clubs/${id}`, { method: 'PATCH', body: input });
}

export function joinClub(id: string): Promise<ClubMemberResult> {
  return api<ClubMemberResult>(`/clubs/${id}/members`, { method: 'POST', body: {} });
}

export function leaveClub(id: string, userId: string): Promise<LeaveClubResult> {
  return api<LeaveClubResult>(`/clubs/${id}/members/${userId}`, { method: 'DELETE' });
}

export function listClubActivities(
  clubId: string,
  params: {
    status?: ActivityListFilter;
    includeArchived?: boolean;
    q?: string;
    cursor?: string;
    limit?: number;
  } = {},
): Promise<Paginated<ActivitySummary>> {
  return api<Paginated<ActivitySummary>>(`/clubs/${clubId}/activities`, {
    query: {
      status: params.status,
      includeArchived: params.includeArchived,
      q: params.q,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function getActivity(clubId: string, activityId: string): Promise<ActivityDetail> {
  return api<ActivityDetail>(`/clubs/${clubId}/activities/${activityId}`);
}

export function createActivity(
  clubId: string,
  input: CreateActivityInput,
): Promise<ActivityDetail> {
  return api<ActivityDetail>(`/clubs/${clubId}/activities`, { method: 'POST', body: input });
}

export function updateActivity(
  clubId: string,
  activityId: string,
  input: UpdateActivityInput,
  version?: number,
): Promise<ActivityDetail> {
  return api<ActivityDetail>(`/clubs/${clubId}/activities/${activityId}`, {
    method: 'PATCH',
    body: input,
    headers:
      version === undefined
        ? undefined
        : { 'If-Match': `W/"activity-${activityId}-v${version}"` },
  });
}

export function rsvpActivity(clubId: string, activityId: string): Promise<SignupResult> {
  return api<SignupResult>(`/clubs/${clubId}/activities/${activityId}/rsvp`, {
    method: 'POST',
    body: {},
  });
}

export function cancelActivity(
  clubId: string,
  activityId: string,
  reason: string,
): Promise<CancelActivityResult> {
  return api<CancelActivityResult>(`/clubs/${clubId}/activities/${activityId}/cancel`, {
    method: 'POST',
    body: { reason },
  });
}

export function cancelRsvp(clubId: string, activityId: string): Promise<CancelSignupResult> {
  return api<CancelSignupResult>(`/clubs/${clubId}/activities/${activityId}/rsvp`, {
    method: 'DELETE',
  });
}
