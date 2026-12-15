import { api } from '@/api/client';
import type {
  FestivalBlessing,
  FestivalBlessingList,
  FestivalClaimResponse,
  FestivalCurrent,
  FestivalUpdateResponse,
} from './types';

export function getCurrentFestival(params: { festival?: string; cursor?: string; limit?: number } = {}) {
  return api<FestivalCurrent>('/festival/current', { query: params });
}

export function claimFestival(festivalId: string) {
  return api<FestivalClaimResponse>(`/festival/${festivalId}/claim`, {
    method: 'POST',
    body: { festivalId },
  });
}

export function listBlessings(festivalId: string, cursor?: string, limit = 20) {
  return api<FestivalBlessingList>(`/festival/${festivalId}/blessings`, {
    query: { cursor, limit },
  });
}

export function createBlessing(festivalId: string, text: string) {
  return api<FestivalBlessing>(`/festival/${festivalId}/blessings`, {
    method: 'POST',
    body: { text },
  });
}

export function deleteBlessing(blessingId: string) {
  return api<void>(`/festival/blessings/${blessingId}`, { method: 'DELETE' });
}

export interface FestivalUpdateInput {
  status?: 'draft' | 'active' | 'ended';
  blessingReadOnly?: boolean;
  gift?: string;
  date?: string;
  name?: string;
  description?: string;
}

export function updateFestival(festivalId: string, body: FestivalUpdateInput) {
  return api<FestivalUpdateResponse>(`/admin/festivals/${festivalId}`, {
    method: 'PATCH',
    body,
  });
}
