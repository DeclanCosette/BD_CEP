/** 状态与枚举唯一来源（doc/modules/_shared.md §2）。 */

export const CONTENT_STATUSES = ['draft', 'pending', 'published', 'rejected', 'archived'] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const VISIBILITIES = ['all', 'department', 'self'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

export const ACTIVITY_SIGNUP_STATUSES = ['joined', 'waitlist', 'cancelled'] as const;
export type ActivitySignupStatus = (typeof ACTIVITY_SIGNUP_STATUSES)[number];

export const ACTIVITY_STATUSES = ['draft', 'published', 'ongoing', 'ended', 'cancelled'] as const;
export type ActivityStatus = (typeof ACTIVITY_STATUSES)[number];

export const POLL_STATUSES = ['draft', 'open', 'closed', 'cancelled'] as const;
export type PollStatus = (typeof POLL_STATUSES)[number];

export const POLL_KINDS = ['poll', 'survey'] as const;
export type PollKind = (typeof POLL_KINDS)[number];

export const CARD_STATUSES = ['issued', 'redeemed', 'expired'] as const;
export type CardStatus = (typeof CARD_STATUSES)[number];

export const VIDEO_KINDS = ['live', 'replay', 'upcoming'] as const;
export type VideoKind = (typeof VIDEO_KINDS)[number];

export const VIDEO_STATUSES = ['draft', 'scheduled', 'live', 'ended', 'archived'] as const;
export type VideoStatus = (typeof VIDEO_STATUSES)[number];

export const HONOR_PERIOD_STATUSES = ['draft', 'open', 'closed', 'published'] as const;
export type HonorPeriodStatus = (typeof HONOR_PERIOD_STATUSES)[number];

export const FESTIVAL_STATUSES = ['draft', 'active', 'ended'] as const;
export type FestivalStatus = (typeof FESTIVAL_STATUSES)[number];

export const RESOURCE_STATUSES = ['available', 'reserved', 'completed', 'offline'] as const;
export type ResourceStatus = (typeof RESOURCE_STATUSES)[number];

export const RESOURCE_KINDS = ['give', 'borrow', 'swap'] as const;
export type ResourceKind = (typeof RESOURCE_KINDS)[number];

export const RESOURCE_REQUEST_STATUSES = ['pending', 'accepted', 'rejected', 'cancelled'] as const;
export type ResourceRequestStatus = (typeof RESOURCE_REQUEST_STATUSES)[number];

export const KBAR_POST_STATUSES = ['pending', 'published', 'hidden', 'deleted'] as const;
export type KbarPostStatus = (typeof KBAR_POST_STATUSES)[number];

export const CEO_MESSAGE_STATUSES = ['pending', 'replied', 'hidden'] as const;
export type CeoMessageStatus = (typeof CEO_MESSAGE_STATUSES)[number];

export const GAME_ATTEMPT_STATUSES = ['in_progress', 'submitted', 'abandoned'] as const;
export type GameAttemptStatus = (typeof GAME_ATTEMPT_STATUSES)[number];

export const APP_STATUSES = ['mounted', 'available', 'planned', 'offline'] as const;
export type AppStatus = (typeof APP_STATUSES)[number];

export const POINTS_EVENT_TYPES = [
  'forum_post_published',
  'forum_comment_created',
  'qa_answer',
  'qa_answer_accepted',
  'qa_question_created',
  'card_sent',
  'card_received',
  'activity_attended',
  'poll_vote_cast',
  'game_completed',
  'manual_adjustment',
] as const;
export type PointsEventType = (typeof POINTS_EVENT_TYPES)[number];

export const SEARCH_TYPES = ['all', 'news', 'forum', 'docs', 'qa', 'resources', 'videos'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export const NOTIFICATION_TYPES = [
  'review.passed',
  'review.rejected',
  'forum.comment',
  'forum.mention',
  'qa.answer',
  'qa.mention',
  'qa.accepted',
  'card.received',
  'card.redeemed',
  'activity.waitlist',
  'activity.cancelled',
  'activity.deadline',
  'care.anniversary',
  'care.package',
  'care.coffee',
  'honor.result',
  'docs.updated',
  'system.notice',
] as const;
export type NotificationType = (typeof NOTIFICATION_TYPES)[number];

export type UserStatus = 'active' | 'disabled';
