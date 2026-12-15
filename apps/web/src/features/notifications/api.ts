import { api } from '@/api/client';
import type {
  MarkReadResponse,
  NotificationListResponse,
  NotificationPreference,
  NotificationPreferencePayload,
  NotificationUnreadResponse,
  ReadAllResponse,
} from './types';

export interface NotificationListParams {
  unread?: boolean;
  /** 逗号分隔的类型白名单。 */
  type?: string;
  cursor?: string;
  limit?: number;
}

export function fetchNotifications(params: NotificationListParams): Promise<NotificationListResponse> {
  return api<NotificationListResponse>('/notifications', {
    query: {
      unread: params.unread ? 'true' : undefined,
      type: params.type || undefined,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function fetchUnreadCount(): Promise<NotificationUnreadResponse> {
  return api<NotificationUnreadResponse>('/notifications/unread-count');
}

export function markNotificationRead(id: string): Promise<MarkReadResponse> {
  return api<MarkReadResponse>(`/notifications/${encodeURIComponent(id)}/read`, { method: 'POST' });
}

export function markAllNotificationsRead(before?: string): Promise<ReadAllResponse> {
  return api<ReadAllResponse>('/notifications/read-all', {
    method: 'POST',
    body: before ? { before } : {},
  });
}

export function deleteNotification(id: string): Promise<void> {
  return api<void>(`/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export function fetchNotificationPreferences(): Promise<NotificationPreference> {
  return api<NotificationPreference>('/notifications/preferences');
}

export function updateNotificationPreferences(
  payload: NotificationPreferencePayload,
  version?: number,
): Promise<NotificationPreference> {
  return api<NotificationPreference>('/notifications/preferences', {
    method: 'PATCH',
    body: payload,
    headers:
      version !== undefined
        ? { 'If-Match': `W/"notif-pref-${version}"` }
        : undefined,
  });
}
