import { api } from '@/api/client';
import type {
  LiveEndResult,
  PlaybackTicket,
  ReservationResult,
  VideoCreateResult,
  VideoDetail,
  VideoEditorPayload,
  VideoListResponse,
} from './types';

export type VideoFilter = 'all' | 'live' | 'replay' | 'upcoming';

export function listVideos(query: { kind?: VideoFilter; cursor?: string; limit?: number; scope?: string }) {
  return api<VideoListResponse>('/videos', { query });
}

export function getVideo(id: string) {
  return api<VideoDetail>(`/videos/${id}`);
}

export function reserveVideo(id: string) {
  return api<ReservationResult>(`/videos/${id}/reserve`, {
    method: 'POST',
    body: { source: 'detail' },
  });
}

export function cancelReserve(id: string) {
  return api<void>(`/videos/${id}/reserve`, { method: 'DELETE' });
}

export function requestPlaybackTicket(id: string) {
  return api<PlaybackTicket>(`/videos/${id}/playback-ticket`, {
    method: 'POST',
    body: { quality: 'auto' },
  });
}

export function createVideo(payload: VideoEditorPayload) {
  return api<VideoCreateResult>('/videos', { method: 'POST', body: payload });
}

export function updateVideo(id: string, payload: VideoEditorPayload, updatedAt?: string | null) {
  const headers: Record<string, string> = {};
  if (updatedAt) {
    const epoch = Math.floor(new Date(updatedAt).getTime() / 1000);
    headers['If-Match'] = `W/"video-${id}-${epoch}"`;
  }
  return api<VideoCreateResult>(`/videos/${id}`, { method: 'PATCH', body: payload, headers });
}

export function publishVideo(id: string) {
  return api<{ id: string; status: string; scheduled: boolean }>(`/videos/${id}/publish`, {
    method: 'POST',
    body: { publishedAt: null },
  });
}

export function archiveVideo(id: string, reason: string) {
  return api<{ id: string; status: string; archivedAt: string }>(`/videos/${id}/archive`, {
    method: 'POST',
    body: { reason },
  });
}

export function endLive(id: string, playbackUrl?: string | null) {
  return api<LiveEndResult>(`/videos/${id}/live/end`, {
    method: 'POST',
    body: { playbackUrl: playbackUrl?.trim() || null },
  });
}
