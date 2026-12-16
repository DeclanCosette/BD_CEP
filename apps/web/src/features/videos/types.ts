export type VideoKind = 'live' | 'replay' | 'upcoming';
export type VideoStatus = 'draft' | 'scheduled' | 'live' | 'ended' | 'archived';

export interface VideoHost {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

export interface VideoSummary {
  id: string;
  kind: VideoKind;
  status: VideoStatus;
  title: string;
  description: string;
  host: VideoHost;
  coverUrl: string | null;
  durationSeconds: number | null;
  startAt: string | null;
  endAt: string | null;
  viewerCount: number;
  reservationCount: number;
  playable: boolean;
  playbackStatus: string;
  publishedAt: string | null;
}

export interface VideoDetail extends VideoSummary {
  reservedByMe: boolean;
  reservationClosed: boolean;
  updatedAt: string;
  related: VideoSummary[];
}

export interface VideoListResponse {
  items: VideoSummary[];
  nextCursor: string | null;
  total?: number;
}

export interface ReservationResult {
  videoId: string;
  reserved: boolean;
  reservationCount: number;
  reservedAt: string | null;
}

export interface PlaybackTicket {
  ticketId: string;
  videoId: string;
  playbackUrl: string;
  expiresAt: string;
  expiresInSeconds: number;
  quality: string;
}

export interface VideoEditorPayload {
  kind: 'replay' | 'upcoming' | 'live';
  title: string;
  description?: string;
  hostId?: string;
  coverKey?: string | null;
  playbackUrl?: string | null;
  streamUrl?: string | null;
  startAt?: string | null;
  endAt?: string | null;
  durationSeconds?: number | null;
}

export interface LiveEndResult {
  id: string;
  kind: 'replay';
  status: 'ended';
  endedAt: string;
  playable: boolean;
  playbackStatus: string;
  durationSeconds: number | null;
}

export interface VideoCreateResult {
  id: string;
  kind: string;
  status: string;
  title: string;
  playbackStatus: string;
  transcodeStatus: string;
  createdAt: string;
  updatedAt: string;
}
