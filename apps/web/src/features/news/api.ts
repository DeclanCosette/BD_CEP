import { api } from '@/api/client';
import type { components } from '@/api/types/openapi';

export type NewsSummary = components['schemas']['NewsSummary'];
export type NewsDetail = components['schemas']['NewsDetail'];
export type NewsBlock = components['schemas']['NewsBlock'];
export type NewsList = components['schemas']['NewsList'];
export type NewsCategoryList = components['schemas']['NewsCategoryList'];
export type NewsManageItem = components['schemas']['NewsManageItem'];
export type NewsManageList = components['schemas']['NewsManageList'];
export type NewsCreateRequest = components['schemas']['NewsCreateRequest'];
export type NewsUpdateRequest = components['schemas']['NewsUpdateRequest'];
export type NewsShareLinkResponse = components['schemas']['NewsShareLinkResponse'];
export type NewsShareExternalResponse = components['schemas']['NewsShareExternalResponse'];
export type SharedNews = components['schemas']['SharedNews'];
export type NewsCategoryCode = NewsSummary['category'];

export interface NewsListQuery {
  category?: string;
  tag?: string;
  cursor?: string;
  limit?: number;
}

export interface ManageQuery {
  status?: string;
  category?: string;
  q?: string;
  cursor?: string;
  limit?: number;
}

export const CATEGORY_OPTIONS: Array<{ code: NewsCategoryCode; name: string }> = [
  { code: 'company_news', name: '公司要闻' },
  { code: 'notice', name: '通知公告' },
  { code: 'culture', name: '文化活动' },
  { code: 'industry', name: '行业观察' },
];

export const CATEGORY_NAME: Record<string, string> = Object.fromEntries(
  CATEGORY_OPTIONS.map((item) => [item.code, item.name]),
);

export const STATUS_NAME: Record<string, string> = {
  draft: '草稿',
  published: '已发布',
  scheduled: '定时',
  archived: '已下架',
  deleted: '已删除',
};

export function fetchNewsList(query: NewsListQuery = {}): Promise<NewsList> {
  return api<NewsList>('/news', { query: { ...query } });
}

export function fetchCategories(): Promise<NewsCategoryList> {
  return api<NewsCategoryList>('/news/categories');
}

export function fetchNewsDetail(id: string, previewToken?: string): Promise<components['schemas']['NewsDetailResponse']> {
  return api(`/news/${id}`, { query: { previewToken } });
}

export function reportView(id: string): Promise<{ viewCount: number }> {
  return api(`/news/${id}/views`, { method: 'POST', body: { sessionId: `read_${id}_${Date.now()}` } });
}

export function setLike(id: string, liked: boolean): Promise<{ liked: boolean; likeCount: number }> {
  return api(`/news/${id}/like`, { method: 'POST', body: { liked } });
}

export function createShare(id: string, channel: 'link' | 'forum' | 'external', expiresInDays?: number) {
  return api<NewsShareLinkResponse | NewsShareExternalResponse>(`/news/${id}/share`, {
    method: 'POST',
    body: { channel, expiresInDays },
  });
}

export function revokeShareLink(id: string, shareId: string): Promise<void> {
  return api(`/news/${id}/share-links/${shareId}`, { method: 'DELETE' });
}

export function fetchShared(token: string): Promise<SharedNews> {
  return api<SharedNews>(`/news/shared/${token}`);
}

export function fetchManageList(query: ManageQuery = {}): Promise<NewsManageList> {
  return api<NewsManageList>('/news/manage', { query: { ...query } });
}

export function createNews(payload: NewsCreateRequest) {
  return api<components['schemas']['NewsCreateResponse']>('/news', { method: 'POST', body: payload });
}

export function updateNews(id: string, payload: NewsUpdateRequest, ifMatch?: string) {
  return api<components['schemas']['NewsUpdateResponse']>(`/news/${id}`, {
    method: 'PATCH',
    body: payload,
    headers: ifMatch ? { 'If-Match': ifMatch } : undefined,
  });
}

export function publishNews(id: string, publishedAt: string | null) {
  return api<components['schemas']['NewsPublishResponse']>(`/news/${id}/publish`, {
    method: 'POST',
    body: { publishedAt },
  });
}

export function cancelSchedule(id: string) {
  return api<components['schemas']['NewsStatusResponse']>(`/news/${id}/cancel-schedule`, { method: 'POST' });
}

export function archiveNews(id: string) {
  return api<components['schemas']['NewsStatusResponse']>(`/news/${id}/archive`, { method: 'POST' });
}

export function restoreNews(id: string) {
  return api<components['schemas']['NewsStatusResponse']>(`/news/${id}/restore`, { method: 'POST' });
}

export function deleteNews(id: string): Promise<void> {
  return api(`/news/${id}`, { method: 'DELETE' });
}

export function setPinned(id: string, pinned: boolean) {
  return api<{ id: string; pinned: boolean }>(`/news/${id}/pin`, { method: 'POST', body: { pinned } });
}

export function createPreviewToken(id: string) {
  return api<components['schemas']['NewsPreviewTokenResponse']>(`/news/${id}/preview-token`, { method: 'POST' });
}

export function importNews(file: File, dryRun: boolean) {
  const form = new FormData();
  form.append('file', file);
  form.append('dryRun', String(dryRun));
  return api<components['schemas']['NewsImportResponse']>('/news/import', { method: 'POST', body: form });
}

export function ifMatchOf(id: string, updatedAt: string): string {
  return `W/"news-${id}-${Math.floor(new Date(updatedAt).getTime() / 1000)}"`;
}
