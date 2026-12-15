import { api } from '@/api/client';
import type { HotResponse, SearchResponse, SearchType, SuggestResponse } from './types';

export function fetchSearch(
  q: string,
  type: SearchType,
  cursor?: string,
  limit?: number,
  signal?: AbortSignal,
): Promise<SearchResponse> {
  return api<SearchResponse>('/search', {
    query: { q, type, cursor, limit },
    signal,
  });
}

export function fetchSuggest(q: string, signal?: AbortSignal): Promise<SuggestResponse> {
  return api<SuggestResponse>('/search/suggest', { query: { q, limit: 8 }, signal });
}

export function fetchHot(limit = 10): Promise<HotResponse> {
  return api<HotResponse>('/search/hot', { query: { limit } });
}
