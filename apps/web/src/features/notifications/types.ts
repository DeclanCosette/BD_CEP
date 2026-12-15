/** 19 通知：前端本地类型（与 doc/modules/19-通知.md §3.2 对齐）。 */

export type NotificationChannel = 'inapp' | 'wecom';

export interface NotificationItem {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
  channel: NotificationChannel[];
  sourceType: string | null;
  sourceId: string | null;
}

export interface NotificationListResponse {
  items: NotificationItem[];
  nextCursor: string | null;
  total?: number;
  unreadCount: number;
}

export interface NotificationUnreadResponse {
  unreadCount: number;
  updatedAt: string;
}

export interface NotificationPreferenceType {
  type: string;
  enabled: boolean;
  mandatory: boolean;
}

export interface NotificationQuietHours {
  enabled: boolean;
  start: string;
  end: string;
  timezone: 'Asia/Shanghai';
}

export interface NotificationPreference {
  types: NotificationPreferenceType[];
  quietHours: NotificationQuietHours;
  version: number;
  updatedAt: string;
}

export interface NotificationPreferencePayload {
  types: Array<{ type: string; enabled: boolean }>;
  quietHours: { enabled: boolean; start: string; end: string };
}

export interface ReadAllResponse {
  updatedCount: number;
  unreadCount: number;
  readAt: string;
}

export interface MarkReadResponse {
  id: string;
  readAt: string;
  unreadCount: number;
}
