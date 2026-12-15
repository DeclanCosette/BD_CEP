import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { SEARCH_TYPES, type SearchType } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { DirectoryService } from '../../infra/directory.service';
import { MeiliService } from '../../infra/meili.service';
import { PrismaService } from '../../infra/prisma.service';

const INDEX = 'content';

type ResultType = Exclude<SearchType, 'all'>;
const RESULT_TYPES: ResultType[] = ['news', 'forum', 'docs', 'qa', 'resources', 'videos'];
const LABELS: Record<ResultType, string> = {
  news: '新闻',
  forum: '帖子',
  docs: '知识',
  qa: '问答',
  resources: '资源',
  videos: '视频',
};
const DEFAULT_HOT = ['报销流程', '年假结转', '食堂新窗口', '新人入职', '团建活动', '健康体检'];
const ALL_LIMIT = 5;

interface SearchItem {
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

interface SearchGroup {
  type: ResultType;
  label: string;
  total: number;
  items: SearchItem[];
  nextCursor: string | null;
}

interface GroupResult {
  items: SearchItem[];
  total: number;
  nextCursor: string | null;
}

interface SuggestItem {
  kind: 'title' | 'hot';
  text: string;
  type: string | null;
  route: string | null;
  rank: number | null;
}

interface CursorPayload {
  [key: string]: unknown;
  o: number;
  qh: string;
  t: string;
  v: number;
}

@Injectable()
export class SearchService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly meili: MeiliService,
    private readonly directory: DirectoryService,
  ) {}

  async search(
    user: JwtPayload,
    qRaw: string | undefined,
    typeRaw: string | undefined,
    cursorRaw: string | undefined,
    limitRaw: string | undefined,
  ) {
    const query = this.validateQuery(qRaw);
    const normalizedQuery = this.normalize(query);
    const type = this.validateType(typeRaw);
    const queryHash = this.sha256(normalizedQuery);
    const isAdmin = user.role === 'admin' || user.role === 'ceo';
    const deptScopeIds = await this.directory.deptScopeIds(user.sub);

    const limit = type === 'all' ? ALL_LIMIT : parseLimit(limitRaw, 20, 100);
    let offset = 0;
    if (type !== 'all' && cursorRaw) {
      const cursor = decodeCursor<CursorPayload>(cursorRaw);
      if (
        !cursor ||
        cursor.v !== 1 ||
        cursor.t !== type ||
        cursor.qh !== queryHash ||
        !Number.isFinite(cursor.o) ||
        cursor.o < 0
      ) {
        throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
      }
      offset = Math.floor(cursor.o);
    }

    const targetTypes: ResultType[] = type === 'all' ? RESULT_TYPES : [type];
    const groups: SearchGroup[] = [];
    let degraded = false;
    let fallbackFailures = 0;
    let total = 0;

    for (const target of targetTypes) {
      let group: GroupResult | null = null;
      const meiliHits = await this.meili.search<Record<string, unknown>>(INDEX, normalizedQuery, {
        filter: this.filterFor(target, deptScopeIds, isAdmin),
        limit: limit + 1,
        offset,
      });

      if (meiliHits) {
        group = this.fromMeili(target, meiliHits, offset, limit, normalizedQuery, queryHash);
      } else {
        degraded = true;
        try {
          group = await this.fromDatabase(target, normalizedQuery, offset, limit, deptScopeIds, isAdmin, queryHash);
        } catch {
          fallbackFailures += 1;
        }
      }

      if (group && group.items.length > 0) {
        const groupTotal = type === 'all' ? group.items.length : group.total;
        groups.push({
          type: target,
          label: LABELS[target],
          total: groupTotal,
          items: group.items,
          nextCursor: type === 'all' ? null : group.nextCursor,
        });
        total += groupTotal;
      }
    }

    if (targetTypes.length > 0 && fallbackFailures === targetTypes.length) {
      throw new DomainError('SEARCH_UNAVAILABLE', '搜索暂时不可用，请稍后重试', undefined, 503);
    }

    await this.enrichAuthors(groups);

    void this.prisma.searchQuery
      .create({
        data: {
          queryHash,
          queryLength: [...query].length,
          type,
          resultCount: total,
        },
      })
      .catch(() => undefined);

    const single = type === 'all' ? null : groups[0]?.nextCursor ?? null;
    return {
      query,
      normalizedQuery,
      type,
      degraded,
      groups,
      nextCursor: single,
      total,
    };
  }

  async suggest(user: JwtPayload, qRaw: string | undefined, limitRaw: string | undefined) {
    const raw = (qRaw ?? '').trim();
    if ([...raw].length > 50 || /[\u0000-\u001f\u007f]/.test(raw)) {
      throw new DomainError('SEARCH_QUERY_INVALID', '关键词不能超过 50 个字符或包含控制字符', undefined, 422);
    }
    const limit = Math.min(Math.max(parseLimit(limitRaw, 8, 8), 1), 8);
    const isAdmin = user.role === 'admin' || user.role === 'ceo';
    const deptScopeIds = await this.directory.deptScopeIds(user.sub);
    const items: SuggestItem[] = [];
    let degraded = false;

    if (raw) {
      const prefix = this.normalize(raw);
      const hits = await this.meili.search<Record<string, unknown>>(INDEX, prefix, {
        filter: this.baseFilter(deptScopeIds, isAdmin),
        limit: limit * 2,
        attributesToSearchOn: ['title'],
      });

      if (hits) {
        for (const hit of hits) {
          const h = hit as Record<string, unknown>;
          const type = typeof h.type === 'string' ? h.type : null;
          const title = typeof h.title === 'string' ? h.title : '';
          if (!title) continue;
          items.push({
            kind: 'title',
            text: title,
            type,
            route: typeof h.route === 'string' ? h.route : type && h.id ? this.routeFor(type, String(h.id)) : null,
            rank: null,
          });
        }
      } else {
        degraded = true;
        try {
          items.push(...(await this.databasePrefix(prefix, limit, deptScopeIds, isAdmin)));
        } catch {
          /* 建议降级为空，热门仍返回 */
        }
      }
    }

    const hot = await this.hotKeywords();
    for (let i = 0; i < hot.length && items.length < limit; i += 1) {
      items.push({ kind: 'hot', text: hot[i], type: null, route: null, rank: i + 1 });
    }

    return { query: raw, items: this.dedupeSuggest(items).slice(0, limit), degraded };
  }

  async hot(limitRaw: string | undefined) {
    const limit = parseLimit(limitRaw, 10, 20);
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const previousSince = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);

    let recent = 0;
    let previous = 0;
    try {
      [recent, previous] = await Promise.all([
        this.prisma.searchQuery.count({ where: { createdAt: { gte: since } } }),
        this.prisma.searchQuery.count({ where: { createdAt: { gte: previousSince, lt: since } } }),
      ]);
    } catch {
      /* 聚合不可用时使用默认趋势 */
    }

    const trend: 'up' | 'flat' | 'down' =
      recent > previous * 1.2 ? 'up' : recent < previous * 0.8 ? 'down' : 'flat';
    const keywords = await this.hotKeywords();

    return {
      window: '7d',
      updatedAt: new Date().toISOString(),
      items: keywords.slice(0, limit).map((keyword, index) => ({
        rank: index + 1,
        keyword,
        trend,
      })),
    };
  }

  // ---------------- 查询归一化与校验 ----------------

  private validateQuery(raw: string | undefined): string {
    const query = (raw ?? '').trim();
    const length = [...query].length;
    if (length < 1 || length > 50 || /[\u0000-\u001f\u007f]/.test(query)) {
      throw new DomainError(
        'SEARCH_QUERY_INVALID',
        '请输入 1—50 个字符的关键词',
        { field: 'q', maxLength: 50 },
        422,
      );
    }
    return query;
  }

  private validateType(raw: string | undefined): SearchType {
    const type = (raw ?? 'all') as SearchType;
    if (!(SEARCH_TYPES as readonly string[]).includes(type)) {
      throw new DomainError('SEARCH_TYPE_INVALID', '不支持的搜索类型', { field: 'type' }, 422);
    }
    return type;
  }

  private normalize(text: string): string {
    return text.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();
  }

  private sha256(text: string): string {
    return createHash('sha256').update(text, 'utf8').digest('hex');
  }

  // ---------------- Meilisearch ----------------

  private fromMeili(
    type: ResultType,
    hits: Record<string, unknown>[],
    offset: number,
    limit: number,
    needle: string,
    queryHash: string,
  ): GroupResult {
    const hasMore = hits.length > limit;
    const sliced = hits.slice(0, limit);
    const items = sliced.map((raw) => {
      const h = raw as Record<string, any>;
      const id = String(h.id ?? '');
      const title = typeof h.title === 'string' ? h.title : '';
      const summary = typeof h.summary === 'string' ? h.summary : '';
      const body = typeof h.bodyText === 'string' ? h.bodyText : '';
      const publishedAt =
        typeof h.publishedAt === 'string' ? h.publishedAt : new Date().toISOString();
      return this.toItem({
        type,
        id,
        title,
        summary,
        body,
        tags: Array.isArray(h.tags) ? h.tags.filter((t: unknown): t is string => typeof t === 'string') : [],
        category: typeof h.category === 'string' ? h.category : null,
        authorId: typeof h.authorId === 'string' ? h.authorId : null,
        authorName: typeof h.authorName === 'string' ? h.authorName : '',
        publishedAt,
        route: typeof h.route === 'string' ? h.route : this.routeFor(type, id),
        needle,
      });
    });
    return {
      items,
      total: offset + hits.length,
      nextCursor: hasMore ? encodeCursor({ o: offset + limit, qh: queryHash, t: type, v: 1 }) : null,
    };
  }

  // ---------------- 数据库兜底 ----------------

  private async fromDatabase(
    type: ResultType,
    q: string,
    offset: number,
    limit: number,
    deptScopeIds: string[],
    isAdmin: boolean,
    queryHash: string,
  ): Promise<GroupResult> {
    const take = limit + 1;
    const containsTitle = { title: { contains: q, mode: 'insensitive' as const } };
    const containsSummary = { summary: { contains: q, mode: 'insensitive' as const } };
    const containsBody = { body: { contains: q, mode: 'insensitive' as const } };
    const containsDescription = { description: { contains: q, mode: 'insensitive' as const } };

    switch (type) {
      case 'news': {
        const where = {
          status: 'published',
          deletedAt: null,
          publishedAt: { lte: new Date() },
          OR: [containsTitle, containsSummary],
        };
        const [rows, total] = await Promise.all([
          this.prisma.news.findMany({
            where,
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            skip: offset,
            take,
          }),
          this.prisma.news.count({ where }),
        ]);
        return this.fromRows(
          type,
          rows,
          total,
          offset,
          limit,
          queryHash,
          q,
          (row) => ({
            id: row.id,
            title: row.title,
            summary: row.summary ?? '',
            body: this.plainText(row.body),
            tags: row.tags,
            category: row.category,
            authorId: row.authorId,
            publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
          }),
        );
      }
      case 'forum': {
        const where = {
          status: 'published',
          deletedAt: null,
          publishedAt: { lte: new Date() },
          OR: [containsTitle, containsBody],
        };
        const [rows, total] = await Promise.all([
          this.prisma.forumPost.findMany({
            where,
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            skip: offset,
            take,
          }),
          this.prisma.forumPost.count({ where }),
        ]);
        return this.fromRows(
          type,
          rows,
          total,
          offset,
          limit,
          queryHash,
          q,
          (row) => ({
            id: row.id,
            title: row.title,
            summary: row.body.slice(0, 120),
            body: row.body,
            tags: row.tags,
            category: row.board,
            authorId: row.authorId,
            publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
          }),
        );
      }
      case 'docs': {
        const visibility = isAdmin
          ? {}
          : {
              OR: [
                { visibility: 'all' },
                { visibility: 'department', departmentIds: { hasSome: deptScopeIds } },
              ],
            };
        const where = {
          status: 'published',
          deletedAt: null,
          publishedAt: { lte: new Date() },
          AND: [visibility, { OR: [containsTitle, containsSummary] }],
        };
        const [rows, total] = await Promise.all([
          this.prisma.doc.findMany({
            where,
            orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
            skip: offset,
            take,
          }),
          this.prisma.doc.count({ where }),
        ]);
        return this.fromRows(
          type,
          rows,
          total,
          offset,
          limit,
          queryHash,
          q,
          (row) => ({
            id: row.id,
            title: row.title,
            summary: row.summary ?? '',
            body: this.plainText(row.body),
            tags: [],
            category: row.category,
            authorId: row.authorId,
            publishedAt: (row.publishedAt ?? row.createdAt).toISOString(),
          }),
        );
      }
      case 'qa': {
        const where = {
          status: 'published',
          deletedAt: null,
          OR: [containsTitle, containsBody],
        };
        const [rows, total] = await Promise.all([
          this.prisma.question.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            skip: offset,
            take,
          }),
          this.prisma.question.count({ where }),
        ]);
        return this.fromRows(
          type,
          rows,
          total,
          offset,
          limit,
          queryHash,
          q,
          (row) => ({
            id: row.id,
            title: row.title,
            summary: row.body.slice(0, 120),
            body: row.body,
            tags: row.tags,
            category: row.solved ? '已解决' : '待解决',
            authorId: row.authorId,
            publishedAt: row.createdAt.toISOString(),
          }),
        );
      }
      case 'resources': {
        const where = {
          deletedAt: null,
          status: { in: ['available', 'reserved'] },
          OR: [containsTitle, containsDescription],
        };
        const [rows, total] = await Promise.all([
          this.prisma.resource.findMany({
            where,
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
            skip: offset,
            take,
          }),
          this.prisma.resource.count({ where }),
        ]);
        return this.fromRows(
          type,
          rows,
          total,
          offset,
          limit,
          queryHash,
          q,
          (row) => ({
            id: row.id,
            title: row.title,
            summary: (row.description ?? '').slice(0, 120),
            body: row.description ?? '',
            tags: [],
            category: row.kind,
            authorId: row.ownerId,
            publishedAt: row.createdAt.toISOString(),
          }),
        );
      }
      case 'videos': {
        const where = {
          deletedAt: null,
          status: { in: ['scheduled', 'ended'] },
          kind: { in: ['replay', 'upcoming'] },
          OR: [containsTitle, containsDescription],
        };
        const [rows, total] = await Promise.all([
          this.prisma.video.findMany({
            where,
            orderBy: [{ startAt: 'desc' }, { id: 'desc' }],
            skip: offset,
            take,
          }),
          this.prisma.video.count({ where }),
        ]);
        return this.fromRows(
          type,
          rows,
          total,
          offset,
          limit,
          queryHash,
          q,
          (row) => ({
            id: row.id,
            title: row.title,
            summary: (row.description ?? '').slice(0, 120),
            body: row.description ?? '',
            tags: [],
            category: row.kind,
            authorId: row.hostId,
            publishedAt: (row.startAt ?? row.publishedAt ?? row.updatedAt).toISOString(),
          }),
        );
      }
      default:
        return { items: [], total: 0, nextCursor: null };
    }
  }

  private fromRows<T extends { id: string }>(
    type: ResultType,
    rows: T[],
    total: number,
    offset: number,
    limit: number,
    queryHash: string,
    needle: string,
    map: (row: T) => {
      id: string;
      title: string;
      summary: string;
      body: string;
      tags: string[];
      category: string | null;
      authorId: string | null;
      publishedAt: string;
    },
  ): GroupResult {
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit).map((row) => {
      const m = map(row);
      return this.toItem({
        type,
        id: m.id,
        title: m.title,
        summary: m.summary,
        body: m.body,
        tags: m.tags,
        category: m.category,
        authorId: m.authorId,
        authorName: '',
        publishedAt: m.publishedAt,
        route: this.routeFor(type, m.id),
        needle,
      });
    });
    return {
      items,
      total,
      nextCursor: hasMore ? encodeCursor({ o: offset + limit, qh: queryHash, t: type, v: 1 }) : null,
    };
  }

  private async databasePrefix(
    prefix: string,
    limit: number,
    deptScopeIds: string[],
    isAdmin: boolean,
  ): Promise<SuggestItem[]> {
    const startsTitle = { title: { startsWith: prefix, mode: 'insensitive' as const } };
    const visibility = isAdmin
      ? {}
      : {
          OR: [
            { visibility: 'all' },
            { visibility: 'department', departmentIds: { hasSome: deptScopeIds } },
          ],
        };

    const [news, forum, docs, qa, resources, videos] = await Promise.all([
      this.prisma.news.findMany({
        where: { status: 'published', deletedAt: null, publishedAt: { lte: new Date() }, ...startsTitle },
        select: { id: true, title: true },
        take: limit,
      }),
      this.prisma.forumPost.findMany({
        where: { status: 'published', deletedAt: null, publishedAt: { lte: new Date() }, ...startsTitle },
        select: { id: true, title: true },
        take: limit,
      }),
      this.prisma.doc.findMany({
        where: {
          status: 'published',
          deletedAt: null,
          publishedAt: { lte: new Date() },
          AND: [visibility, startsTitle],
        },
        select: { id: true, title: true },
        take: limit,
      }),
      this.prisma.question.findMany({
        where: { status: 'published', deletedAt: null, ...startsTitle },
        select: { id: true, title: true },
        take: limit,
      }),
      this.prisma.resource.findMany({
        where: {
          deletedAt: null,
          status: { in: ['available', 'reserved'] },
          ...startsTitle,
        },
        select: { id: true, title: true },
        take: limit,
      }),
      this.prisma.video.findMany({
        where: {
          deletedAt: null,
          status: { in: ['scheduled', 'ended'] },
          kind: { in: ['replay', 'upcoming'] },
          ...startsTitle,
        },
        select: { id: true, title: true },
        take: limit,
      }),
    ]);

    const rows: Array<{ type: ResultType; id: string; title: string }> = [
      ...news.map((r) => ({ type: 'news' as const, ...r })),
      ...forum.map((r) => ({ type: 'forum' as const, ...r })),
      ...docs.map((r) => ({ type: 'docs' as const, ...r })),
      ...qa.map((r) => ({ type: 'qa' as const, ...r })),
      ...resources.map((r) => ({ type: 'resources' as const, ...r })),
      ...videos.map((r) => ({ type: 'videos' as const, ...r })),
    ];

    return rows.map((row) => ({
      kind: 'title' as const,
      text: row.title,
      type: row.type,
      route: this.routeFor(row.type, row.id),
      rank: null,
    }));
  }

  // ---------------- 映射与高亮 ----------------

  private toItem(input: {
    type: ResultType;
    id: string;
    title: string;
    summary: string;
    body: string;
    tags: string[];
    category: string | null;
    authorId: string | null;
    authorName: string;
    publishedAt: string;
    route: string;
    needle: string;
  }): SearchItem {
    const needle = input.needle;
    const titleHighlight = this.highlight(input.title, needle);
    const source = input.body || input.summary;
    const snippet = this.snippet(source, needle);
    return {
      uid: `${input.type}:${input.id}`,
      type: input.type,
      id: input.id,
      title: input.title,
      summary: input.summary,
      snippet: snippet.text,
      highlights: { title: titleHighlight, snippet: snippet.offsets },
      category: input.category,
      tags: input.tags,
      author: input.authorId ? { id: input.authorId, name: input.authorName } : null,
      publishedAt: input.publishedAt,
      route: input.route,
    };
  }

  private highlight(text: string, needle: string): number[][] {
    if (!text || !needle) return [];
    const offsets: number[][] = [];
    const haystack = text.toLowerCase();
    let from = 0;
    for (;;) {
      const at = haystack.indexOf(needle, from);
      if (at < 0) break;
      offsets.push([at, at + needle.length]);
      from = at + needle.length;
    }
    return offsets;
  }

  private snippet(text: string, needle: string): { text: string; offsets: number[][] } {
    if (!text) return { text: '', offsets: [] };
    const max = 90;
    const at = needle ? text.toLowerCase().indexOf(needle) : -1;
    const start = at > 30 ? at - 30 : 0;
    let out = text.slice(start, start + max);
    if (start > 0) out = `…${out}`;
    if (start + max < text.length) out = `${out}…`;
    return { text: out, offsets: this.highlight(out, needle) };
  }

  private routeFor(type: string, id: string): string {
    switch (type) {
      case 'news':
        return `/news/${id}`;
      case 'forum':
        return `/forum/${id}`;
      case 'docs':
        return `/docs/${id}`;
      case 'qa':
        return `/qa/${id}`;
      case 'resources':
        return `/resources?focus=${id}`;
      case 'videos':
        return `/videos?focus=${id}`;
      default:
        return '/search';
    }
  }

  private plainText(value: unknown): string {
    const parts: string[] = [];
    const walk = (node: unknown): void => {
      if (typeof node === 'string') {
        parts.push(node);
        return;
      }
      if (Array.isArray(node)) {
        node.forEach(walk);
        return;
      }
      if (node && typeof node === 'object') {
        const obj = node as Record<string, unknown>;
        if (typeof obj.text === 'string') parts.push(obj.text);
        for (const [key, child] of Object.entries(obj)) {
          if (key === 'text') continue;
          if (key === 'items' && Array.isArray(child)) child.forEach(walk);
          else if (key === 'body' || key === 'content' || key === 'children') walk(child);
        }
      }
    };
    walk(value);
    return parts.join(' ').replace(/\s+/g, ' ').trim();
  }

  // ---------------- 权限 filter ----------------

  private filterFor(type: ResultType, deptScopeIds: string[], isAdmin: boolean): string {
    const parts = [`type = "${type}"`];
    if (type === 'resources') parts.push('(status = "available" OR status = "reserved")');
    else if (type === 'videos')
      parts.push(
        '(status = "scheduled" OR status = "ended")',
        '(kind = "replay" OR kind = "upcoming")',
      );
    else parts.push('status = "published"');

    if (type === 'docs' && !isAdmin) {
      const list = deptScopeIds.map((id) => `"${id}"`).join(', ');
      parts.push(
        list
          ? `(visibility = "all" OR (visibility = "department" AND departmentIds IN [${list}]))`
          : 'visibility = "all"',
      );
    }
    return parts.join(' AND ');
  }

  private baseFilter(deptScopeIds: string[], isAdmin: boolean): string {
    const parts = [
      '(status = "published" OR (type = "resources" AND (status = "available" OR status = "reserved")) OR (type = "videos" AND (status = "scheduled" OR status = "ended")))',
    ];
    if (!isAdmin) {
      const list = deptScopeIds.map((id) => `"${id}"`).join(', ');
      parts.push(
        list
          ? `(type != "docs" OR visibility = "all" OR (visibility = "department" AND departmentIds IN [${list}]))`
          : '(type != "docs" OR visibility = "all")',
      );
    }
    return parts.join(' AND ');
  }

  // ---------------- 建议 / 热门辅助 ----------------

  private dedupeSuggest(items: SuggestItem[]): SuggestItem[] {
    const seen = new Set<string>();
    const out: SuggestItem[] = [];
    for (const item of items) {
      const key = `${item.text}\u0000${item.type ?? ''}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(item);
    }
    return out;
  }

  private async hotKeywords(): Promise<string[]> {
    try {
      const setting = await this.prisma.adminSetting.findUnique({ where: { key: 'search.hot' } });
      const value = setting?.value as unknown;
      let list: unknown = value;
      if (value && typeof value === 'object' && !Array.isArray(value)) {
        list = (value as Record<string, unknown>).keywords;
      }
      if (Array.isArray(list)) {
        const words = list
          .filter((word): word is string => typeof word === 'string' && word.trim().length > 0)
          .slice(0, 20);
        if (words.length > 0) return words;
      }
    } catch {
      /* 配置不可用时使用默认热词 */
    }
    return DEFAULT_HOT;
  }

  private async enrichAuthors(groups: SearchGroup[]): Promise<void> {
    const items = groups.flatMap((group) => group.items);
    const ids = items
      .map((item) => item.author?.id)
      .filter((id): id is string => typeof id === 'string' && id.length > 0);
    if (ids.length === 0) return;
    const users = await this.directory.usersByIds(ids);
    for (const item of items) {
      if (!item.author) continue;
      const user = users.get(item.author.id);
      if (user) item.author.name = user.name;
    }
  }
}
