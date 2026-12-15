import { api } from '@/api/client';
import type {
  AlbumCoverResponse,
  AlbumCreateResponse,
  AlbumDetail,
  AlbumFilter,
  AlbumListResponse,
  AlbumSort,
  AlbumUpdateResponse,
  CreateAlbumInput,
  PhotoAddResponse,
  PhotoDeleteResponse,
  PhotoPage,
  PhotoReorderResponse,
  PresignResult,
  UpdateAlbumInput,
} from './types';

export function fetchAlbums(params: {
  visibility: AlbumFilter;
  sort: AlbumSort;
  cursor?: string;
  limit?: number;
}): Promise<AlbumListResponse> {
  return api<AlbumListResponse>('/albums', {
    query: {
      visibility: params.visibility,
      sort: params.sort,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function fetchAlbum(id: string): Promise<AlbumDetail> {
  return api<AlbumDetail>(`/albums/${id}`);
}

export function createAlbum(input: CreateAlbumInput): Promise<AlbumCreateResponse> {
  return api<AlbumCreateResponse>('/albums', {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
}

export function updateAlbum(id: string, input: UpdateAlbumInput): Promise<AlbumUpdateResponse> {
  return api<AlbumUpdateResponse>(`/albums/${id}`, {
    method: 'PATCH',
    body: input,
    headers: {
      'Idempotency-Key': crypto.randomUUID(),
      'If-Match': `W/"album-${id}-${input.version}"`,
    },
  });
}

export function deleteAlbum(id: string, version: number): Promise<void> {
  return api<void>(`/albums/${id}`, {
    method: 'DELETE',
    headers: {
      'Idempotency-Key': crypto.randomUUID(),
      'If-Match': `W/"album-${id}-${version}"`,
    },
  });
}

export function fetchPhotos(id: string, params: { cursor?: string; limit?: number } = {}): Promise<PhotoPage> {
  return api<PhotoPage>(`/albums/${id}/photos`, {
    query: { cursor: params.cursor, limit: params.limit ?? 60 },
  });
}

export function addPhoto(
  id: string,
  input: { mediaId: string; caption?: string; albumUploadSource?: 'web' | 'wecom' },
): Promise<PhotoAddResponse> {
  return api<PhotoAddResponse>(`/albums/${id}/photos`, {
    method: 'POST',
    body: { albumUploadSource: 'web', ...input },
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
}

export function deletePhoto(id: string, photoId: string, version: number): Promise<PhotoDeleteResponse> {
  return api<PhotoDeleteResponse>(`/albums/${id}/photos/${photoId}`, {
    method: 'DELETE',
    query: { version },
    headers: {
      'Idempotency-Key': crypto.randomUUID(),
      'If-Match': `W/"album-${id}-${version}"`,
    },
  });
}

export function reorderPhotos(id: string, photoIds: string[], version: number): Promise<PhotoReorderResponse> {
  return api<PhotoReorderResponse>(`/albums/${id}/photos/reorder`, {
    method: 'POST',
    body: { photoIds, version },
    headers: {
      'Idempotency-Key': crypto.randomUUID(),
      'If-Match': `W/"album-${id}-${version}"`,
    },
  });
}

export function setCover(id: string, photoId: string, version: number): Promise<AlbumCoverResponse> {
  return api<AlbumCoverResponse>(`/albums/${id}/cover`, {
    method: 'POST',
    body: { photoId, version },
    headers: {
      'Idempotency-Key': crypto.randomUUID(),
      'If-Match': `W/"album-${id}-${version}"`,
    },
  });
}

export function presignUpload(file: File): Promise<PresignResult> {
  return api<PresignResult>('/media/presign-upload', {
    method: 'POST',
    body: {
      filename: file.name,
      contentType: file.type || 'application/octet-stream',
      size: file.size,
      scope: 'albums',
    },
  });
}

export function completeUpload(mediaId: string): Promise<{ id: string; key: string; url: string }> {
  return api<{ id: string; key: string; url: string }>('/media/complete', {
    method: 'POST',
    body: { mediaId },
  });
}

/** 直传对象存储；失败抛出，由调用方标记单张失败。 */
export async function uploadToStorage(url: string, file: File): Promise<void> {
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'Content-Type': file.type || 'application/octet-stream' },
    body: file,
  });
  if (!res.ok) throw new Error(`上传失败（${res.status}）`);
}
