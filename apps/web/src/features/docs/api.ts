import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type DocVisibility = 'all' | 'department' | 'admin';
export type DocStatus = 'draft' | 'published' | 'archived';
export type DocSort = 'updated' | 'popular' | 'title';
export type DocScope = 'all' | 'mine' | 'department';

export interface DocAuthor {
  id: string;
  name: string;
  dept: string;
  title: string | null;
  avatarUrl: string | null;
}

export interface DocSummary {
  id: string;
  title: string;
  category: string;
  summary: string | null;
  excerpt: string;
  author: DocAuthor;
  viewCount: number;
  createdAt: string;
  canEdit: boolean;
}

export interface DocFeedbackState {
  helpfulCount: number;
  notHelpfulCount: number;
  myHelpful: boolean | null;
}

export interface DocDetail extends DocSummary {
  body: unknown;
  visibility: DocVisibility;
  departmentIds: string[];
  status: DocStatus;
  version: number;
  publishedAt: string | null;
  updatedAt: string;
  updatedBy: DocAuthor | null;
  feedback: DocFeedbackState;
  versionsCount: number;
  canDelete: boolean;
  canPublish: boolean;
  canArchive: boolean;
}

export interface ManagedDoc extends DocSummary {
  status: DocStatus;
  visibility: DocVisibility;
  departmentIds: string[];
  version: number;
  publishedAt: string | null;
  updatedAt: string;
}

export interface DocManageCounts {
  total: number;
  draft: number;
  published: number;
  archived: number;
}

export interface DocManageResponse extends Paginated<ManagedDoc> {
  counts: DocManageCounts;
}

export interface DocCategory {
  category: string;
  count: number;
}

export interface DocCategoryResponse {
  items: DocCategory[];
  total: number;
}

export interface DocVersionItem {
  docId: string;
  version: number;
  title: string;
  createdBy: DocAuthor | null;
  createdAt: string;
  current: boolean;
}

export type DocVersionListResponse = Paginated<DocVersionItem>;

export interface DocVersionDetail extends DocVersionItem {
  body: unknown;
}

export interface DocFeedbackResult {
  docId: string;
  helpful: boolean;
  helpfulCount: number;
  notHelpfulCount: number;
  myHelpful: boolean | null;
}

export interface DocExportResult {
  docId: string;
  title: string;
  format: 'md';
  filename: string;
  contentType: string;
  content: string;
  exportedAt: string;
}

export interface CreateDocInput {
  title: string;
  category: string;
  summary?: string;
  body: unknown;
  visibility?: DocVisibility;
  departmentIds?: string[];
}

export interface UpdateDocInput {
  title?: string;
  category?: string;
  summary?: string;
  body?: unknown;
  visibility?: DocVisibility;
  departmentIds?: string[];
}

export interface PublishDocInput {
  visibility?: DocVisibility;
  departmentIds?: string[];
  note?: string;
}

export interface ArchiveDocInput {
  reason?: string;
}

export interface ImportDocItemInput extends CreateDocInput {}

export interface ImportDocsResult {
  created: Array<{ id: string; title: string }>;
  failed: Array<{ title: string; code: string; message: string }>;
}

export interface DocListParams {
  q?: string;
  category?: string;
  sort?: DocSort;
  scope?: DocScope;
  cursor?: string;
  limit?: number;
}

export function listDocs(params: DocListParams = {}): Promise<Paginated<DocSummary>> {
  return api<Paginated<DocSummary>>('/docs', {
    query: {
      q: params.q,
      category: params.category,
      sort: params.sort,
      scope: params.scope,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function listDocCategories(): Promise<DocCategoryResponse> {
  return api<DocCategoryResponse>('/docs/categories');
}

export function listDocsForManage(params: {
  status?: DocStatus | 'all';
  category?: string;
  q?: string;
  mine?: boolean;
  cursor?: string;
  limit?: number;
}): Promise<DocManageResponse> {
  return api<DocManageResponse>('/docs/manage', {
    query: {
      status: params.status === 'all' ? undefined : params.status,
      category: params.category,
      q: params.q,
      mine: params.mine,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

export function getDoc(id: string): Promise<DocDetail> {
  return api<DocDetail>(`/docs/${id}`);
}

export function exportDoc(id: string): Promise<DocExportResult> {
  return api<DocExportResult>(`/docs/${id}/export`);
}

export function listDocVersions(
  id: string,
  cursor?: string,
  limit = 30,
): Promise<DocVersionListResponse> {
  return api<DocVersionListResponse>(`/docs/${id}/versions`, {
    query: { cursor, limit },
  });
}

export function getDocVersion(id: string, version: number): Promise<DocVersionDetail> {
  return api<DocVersionDetail>(`/docs/${id}/versions/${version}`);
}

export function createDoc(input: CreateDocInput): Promise<DocDetail> {
  return api<DocDetail>('/docs', { method: 'POST', body: input });
}

export function importDocs(items: ImportDocItemInput[]): Promise<ImportDocsResult> {
  return api<ImportDocsResult>('/docs/import', { method: 'POST', body: { items } });
}

export function updateDoc(id: string, input: UpdateDocInput): Promise<DocDetail> {
  return api<DocDetail>(`/docs/${id}`, { method: 'PATCH', body: input });
}

export function deleteDoc(id: string): Promise<void> {
  return api<void>(`/docs/${id}`, { method: 'DELETE' });
}

export function publishDoc(id: string, input: PublishDocInput = {}): Promise<DocDetail> {
  return api<DocDetail>(`/docs/${id}/publish`, { method: 'POST', body: input });
}

export function archiveDoc(id: string, input: ArchiveDocInput = {}): Promise<DocDetail> {
  return api<DocDetail>(`/docs/${id}/archive`, { method: 'POST', body: input });
}

export function submitDocFeedback(id: string, helpful: boolean): Promise<DocFeedbackResult> {
  return api<DocFeedbackResult>(`/docs/${id}/feedback`, {
    method: 'POST',
    body: { helpful },
  });
}

export function rollbackDocVersion(id: string, version: number): Promise<DocDetail> {
  return api<DocDetail>(`/docs/${id}/versions/${version}/rollback`, {
    method: 'POST',
    body: {},
  });
}
