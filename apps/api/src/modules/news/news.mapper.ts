import type { News, NewsShareLink } from '@prisma/client';
import type { UserSummary } from '@bd/shared';
import { categoryLabel } from './news.validation';

export interface NewsBlock {
  type: string;
  text?: string;
  level?: number;
  mediaId?: string;
  url?: string;
  width?: number;
  height?: number;
  alt?: string;
  caption?: string;
  cite?: string;
  ordered?: boolean;
  items?: string[];
  headers?: string[];
  rows?: string[][];
  href?: string;
}

export interface NewsAuthorDto {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

export interface NewsSummaryDto {
  id: string;
  title: string;
  summary: string;
  category: string;
  tags: string[];
  author: NewsAuthorDto;
  publishedAt: string | null;
  viewCount: number;
  likeCount: number;
  pinned: boolean;
  featured: boolean;
  coverUrl: string | null;
}

export interface NewsManageItemDto extends NewsSummaryDto {
  status: string;
  scheduled: boolean;
  coverKey: string | null;
  createdAt: string;
  updatedAt: string;
}

export function authorFrom(user: UserSummary | undefined, fallbackId: string): NewsAuthorDto {
  return {
    id: fallbackId,
    name: user?.name ?? '半岛同事',
    dept: user?.deptName ?? '',
    avatarUrl: null,
  };
}

export function coverUrlOf(key: string | null | undefined, publicUrl: (key: string) => string): string | null {
  return key ? publicUrl(key) : null;
}

export function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

export function toSummary(
  news: News,
  author: NewsAuthorDto,
  likeCount: number,
  featured: boolean,
  publicUrl: (key: string) => string,
): NewsSummaryDto {
  const body = Array.isArray(news.body) ? (news.body as unknown as NewsBlock[]) : [];
  const firstText = body.find((b) => b.type === 'paragraph' && b.text)?.text ?? '';
  return {
    id: news.id,
    title: news.title,
    summary: news.summary ?? (firstText ? `${firstText.slice(0, 80)}…` : ''),
    category: news.category,
    tags: news.tags ?? [],
    author,
    publishedAt: iso(news.publishedAt),
    viewCount: news.viewCount,
    likeCount,
    pinned: news.pinned,
    featured,
    coverUrl: coverUrlOf(news.coverKey, publicUrl),
  };
}

export function toManageItem(
  news: News,
  author: NewsAuthorDto,
  likeCount: number,
  featured: boolean,
  publicUrl: (key: string) => string,
): NewsManageItemDto {
  return {
    ...toSummary(news, author, likeCount, featured, publicUrl),
    status: news.status,
    scheduled: news.status === 'published' && !!news.publishedAt && news.publishedAt.getTime() > Date.now(),
    coverKey: news.coverKey,
    createdAt: news.createdAt.toISOString(),
    updatedAt: news.updatedAt.toISOString(),
  };
}

export function categoryName(code: string): string {
  return categoryLabel(code);
}

export function shareLinkExpired(link: NewsShareLink, now = new Date()): boolean {
  return !!link.expiresAt && link.expiresAt.getTime() <= now.getTime();
}
