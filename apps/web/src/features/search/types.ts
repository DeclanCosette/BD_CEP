export type SearchType = 'all' | 'news' | 'forum' | 'docs' | 'qa' | 'resources' | 'videos';
export type ResultType = Exclude<SearchType, 'all'>;

export interface SearchItem {
  uid: string;
  type: ResultType;
  id: string;
  title: string;
  summary: string;
  snippet: string;
  highlights: { title: number[][]; snippet: number[][] };
  category: string | null;
  tags: string[];
  author: { id: string; name: string } | null;
  publishedAt: string;
  route: string;
}

export interface SearchGroup {
  type: ResultType;
  label: string;
  total: number;
  items: SearchItem[];
  nextCursor: string | null;
}

export interface SearchResponse {
  query: string;
  normalizedQuery: string;
  type: SearchType;
  degraded: boolean;
  groups: SearchGroup[];
  nextCursor: string | null;
  total: number;
}

export interface SuggestItem {
  kind: 'title' | 'hot';
  text: string;
  type: string | null;
  route: string | null;
  rank: number | null;
}

export interface SuggestResponse {
  query: string;
  items: SuggestItem[];
  degraded: boolean;
}

export interface HotItem {
  rank: number;
  keyword: string;
  trend: 'up' | 'flat' | 'down';
}

export interface HotResponse {
  window: string;
  updatedAt: string;
  items: HotItem[];
}

export const SEARCH_TYPES: Array<{ key: SearchType; label: string }> = [
  { key: 'all', label: '全部' },
  { key: 'news', label: '新闻' },
  { key: 'forum', label: '论坛' },
  { key: 'docs', label: '知识库' },
  { key: 'qa', label: '问答' },
  { key: 'resources', label: '资源' },
  { key: 'videos', label: '视频' },
];

export const TYPE_LABELS: Record<ResultType, string> = {
  news: '新闻',
  forum: '帖子',
  docs: '知识',
  qa: '问答',
  resources: '资源',
  videos: '视频',
};

export function isSearchType(value: unknown): value is SearchType {
  return typeof value === 'string' && SEARCH_TYPES.some((item) => item.key === value);
}
