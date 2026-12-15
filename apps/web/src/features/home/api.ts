import { api } from '@/api/client';
import type { HomeSummary } from '@bd/shared';

export function fetchHomeSummary(): Promise<HomeSummary> {
  return api<HomeSummary>('/home/summary');
}
