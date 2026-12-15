import { Injectable, Logger } from '@nestjs/common';
import type { News, Prisma } from '@prisma/client';
import type { Permission, UserSummary } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { MeiliService } from '../../infra/meili.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import { RedisService } from '../../infra/redis.service';
import { StorageService } from '../../infra/storage.service';
import {
  NEWS_CATEGORY_CODES,
  type NewsCreateDto,
  type NewsManageQueryDto,
  type NewsShareDto,
  type NewsUpdateDto,
} from './dto';
import {
  authorFrom,
  iso,
  shareLinkExpired,
  toManageItem,
  toSummary,
  type NewsAuthorDto,
  type NewsBlock,
  type NewsSummaryDto,
} from './news.mapper';
import { hashToken, issuePreviewToken, newShareToken, verifyPreviewToken } from './news.tokens';
import {
  deriveSummary,
  normalizeCategory,
  plainText,
  validateBody,
  validateSummary,
  validateTags,
  validateTitle,
} from './news.validation';
import { parseMultipart, parseXlsx } from './xlsx';

interface ListCursor {
  [key: string]: unknown;
  p: boolean;
  t: string;
  id: string;
}

interface ManageCursor {
  [key: string]: unknown;
  t: string;
  id: string;
}

interface RequestContext {
  ip?: string;
  ua?: string;
  requestId?: string;
}

@Injectable()
export class NewsService {
  private readonly logger = new Logger('NewsService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly storage: StorageService,
    private readonly meili: MeiliService,
    private readonly redis: RedisService,
  ) {}

  // ---------- 公共读 ----------

  private visibleWhere(): Prisma.NewsWhereInput {
    return { status: 'published', deletedAt: null, publishedAt: { lte: new Date() } };
  }

  private async authors(ids: string[]): Promise<Map<string, UserSummary>> {
    return this.directory.usersByIds(ids);
  }

  private async likeCounts(ids: string[]): Promise<Map<string, number>> {
    if (!ids.length) return new Map();
    const rows = await this.prisma.reaction.groupBy({
      by: ['targetId'],
      where: { targetType: 'news', kind: 'like', targetId: { in: ids } },
      _count: { _all: true },
    });
    return new Map(rows.map((row) => [row.targetId, row._count._all]));
  }

  private async headline(): Promise<News | null> {
    const now = new Date();
    const shanghai = new Date(now.getTime() + 8 * 3600_000);
    const day = shanghai.getUTCDate();
    const periodStart = new Date(
      Date.UTC(shanghai.getUTCFullYear(), shanghai.getUTCMonth(), day <= 15 ? 1 : 16) - 8 * 3600_000,
    );
    return this.prisma.news.findFirst({
      where: { ...this.visibleWhere(), publishedAt: { gte: periodStart, lte: now } },
      orderBy: [{ viewCount: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
    });
  }

  private async mapSummaries(items: News[], featuredId: string | null): Promise<NewsSummaryDto[]> {
    const authorMap = await this.authors(items.map((n) => n.authorId));
    const likes = await this.likeCounts(items.map((n) => n.id));
    return items.map((news) =>
      toSummary(
        news,
        authorFrom(authorMap.get(news.authorId), news.authorId),
        likes.get(news.id) ?? 0,
        news.id === featuredId,
        (key) => this.storage.publicUrl(key),
      ),
    );
  }

  async list(input: { category?: string; tag?: string; cursor?: string; limit?: number }) {
    const category = input.category && input.category !== 'all' ? normalizeCategory(input.category) : null;
    if (input.category && input.category !== 'all' && !category) {
      throw new DomainError('VALIDATION_FAILED', '分类不可用', { code: 'NEWS_INVALID_CATEGORY' }, 422);
    }
    const limit = parseLimit(input.limit, 10, 20);
    const cursor = decodeCursor<ListCursor>(input.cursor);
    const conditions: Prisma.NewsWhereInput[] = [this.visibleWhere()];
    if (category) conditions.push({ category });
    if (input.tag) conditions.push({ tags: { has: input.tag } });
    if (cursor) {
      if (cursor.p) {
        conditions.push({
          OR: [
            { pinned: false },
            { pinned: true, publishedAt: { lt: new Date(cursor.t) } },
            { pinned: true, publishedAt: new Date(cursor.t), id: { lt: cursor.id } },
          ],
        });
      } else {
        conditions.push({
          pinned: false,
          OR: [
            { publishedAt: { lt: new Date(cursor.t) } },
            { publishedAt: new Date(cursor.t), id: { lt: cursor.id } },
          ],
        });
      }
    }
    const where: Prisma.NewsWhereInput = { AND: conditions };
    const rows = await this.prisma.news.findMany({
      where,
      orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);

    const wantHeadline = !cursor && (!input.category || input.category === 'all') && !input.tag;
    const head = wantHeadline ? await this.headline() : null;
    const summaries = await this.mapSummaries(items, head?.id ?? null);
    const headlineDto = head
      ? (await this.mapSummaries([head], head.id))[0]
      : null;

    const last = items[items.length - 1];
    const nextCursor = hasMore && last
      ? encodeCursor({ p: last.pinned, t: last.publishedAt!.toISOString(), id: last.id } satisfies ListCursor)
      : null;

    let total: number | undefined;
    if (!cursor) {
      total = await this.prisma.news.count({ where });
    }
    return { ...pageResult(summaries, nextCursor, total), headline: headlineDto };
  }

  async categories() {
    const grouped = await this.prisma.news.groupBy({
      by: ['category'],
      where: this.visibleWhere(),
      _count: { _all: true },
    });
    const counts = new Map(grouped.map((row) => [row.category, row._count._all]));
    const labels: Record<string, string> = {
      company_news: '公司要闻',
      notice: '通知公告',
      culture: '文化活动',
      industry: '行业观察',
    };
    const items = NEWS_CATEGORY_CODES.map((code) => ({ code, name: labels[code], count: counts.get(code) ?? 0 }));
    return { items, total: items.reduce((sum, item) => sum + item.count, 0) };
  }

  private async findVisibleOrThrow(id: string): Promise<News> {
    const news = await this.prisma.news.findFirst({ where: { id, ...this.visibleWhere() } });
    if (!news) throw new DomainError('NOT_FOUND', '新闻不存在或已下架', { newsId: id }, 404);
    return news;
  }

  private async findAnyOrThrow(id: string): Promise<News> {
    const news = await this.prisma.news.findUnique({ where: { id } });
    if (!news) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    return news;
  }

  private hasManage(user: JwtPayload): boolean {
    return (user.permissions ?? []).includes('news.manage' as Permission);
  }

  async detail(id: string, user: JwtPayload, previewToken?: string) {
    let news = await this.prisma.news.findUnique({ where: { id } });
    const preview = !!news && previewToken
      && this.hasManage(user)
      && verifyPreviewToken(previewToken, id, user.sub);
    if (!news || news.deletedAt) {
      throw new DomainError('NOT_FOUND', '新闻不存在或已下架', { newsId: id }, 404);
    }
    if (!preview) {
      if (news.status !== 'published' || !news.publishedAt || news.publishedAt.getTime() > Date.now()) {
        throw new DomainError('NOT_FOUND', '新闻不存在或已下架', { newsId: id }, 404);
      }
    }
    const [head, likeCount, liked] = await Promise.all([
      this.headline(),
      this.prisma.reaction.count({ where: { targetType: 'news', targetId: id, kind: 'like' } }),
      this.prisma.reaction.findFirst({
        where: { targetType: 'news', targetId: id, kind: 'like', userId: user.sub },
      }),
    ]);
    const authorMap = await this.authors([news.authorId]);
    const summary = toSummary(
      news,
      authorFrom(authorMap.get(news.authorId), news.authorId),
      likeCount,
      head?.id === id,
      (key) => this.storage.publicUrl(key),
    );
    const body = await this.hydrateBody(news.body as unknown as NewsBlock[]);
    const related = await this.related(news);
    return {
      news: { ...summary, body, likedByMe: !!liked, updatedAt: news.updatedAt.toISOString() },
      related,
    };
  }

  private async hydrateBody(body: NewsBlock[]): Promise<NewsBlock[]> {
    const mediaIds = body.filter((b) => b.type === 'image' && b.mediaId).map((b) => b.mediaId!);
    if (!mediaIds.length) return body;
    const assets = await this.prisma.mediaAsset.findMany({ where: { id: { in: mediaIds } } });
    const map = new Map(assets.map((a) => [a.id, a]));
    return body.map((block) => {
      if (block.type !== 'image' || !block.mediaId) return block;
      const asset = map.get(block.mediaId);
      if (!asset) return block;
      return {
        ...block,
        url: this.storage.publicUrl(asset.key),
        width: asset.width ?? block.width,
        height: asset.height ?? block.height,
      };
    });
  }

  private async related(news: News): Promise<NewsSummaryDto[]> {
    const base: Prisma.NewsWhereInput = {
      ...this.visibleWhere(),
      id: { not: news.id },
      category: news.category,
    };
    const rows = await this.prisma.news.findMany({
      where: base,
      orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
      take: 2,
    });
    if (rows.length < 2 && news.tags.length) {
      const more = await this.prisma.news.findMany({
        where: {
          ...this.visibleWhere(),
          id: { notIn: [news.id, ...rows.map((r) => r.id)] },
          tags: { hasSome: news.tags },
        },
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        take: 2 - rows.length,
      });
      rows.push(...more);
    }
    return this.mapSummaries(rows, null);
  }

  // ---------- 互动 ----------

  async reportView(id: string, userId: string) {
    const news = await this.findVisibleOrThrow(id);
    const key = `news:view:${userId}:${id}`;
    const seen = await this.redis.get(key);
    if (seen) return { viewCount: news.viewCount };
    await this.redis.set(key, '1', 30 * 60);
    const updated = await this.prisma.news.update({
      where: { id },
      data: { viewCount: { increment: 1 } },
    });
    return { viewCount: updated.viewCount };
  }

  async setLike(id: string, userId: string, liked: boolean, meta: RequestContext) {
    await this.findVisibleOrThrow(id);
    if (liked) {
      await this.prisma.reaction.upsert({
        where: { targetType_targetId_userId_kind: { targetType: 'news', targetId: id, userId, kind: 'like' } },
        create: { targetType: 'news', targetId: id, userId, kind: 'like' },
        update: {},
      });
    } else {
      await this.prisma.reaction.deleteMany({ where: { targetType: 'news', targetId: id, userId, kind: 'like' } });
    }
    const count = await this.prisma.reaction.count({ where: { targetType: 'news', targetId: id, kind: 'like' } });
    await this.prisma.news.update({ where: { id }, data: { likeCount: count } });
    await this.audit.record({
      actorId: userId,
      action: liked ? 'news.like' : 'news.unlike',
      targetType: 'news',
      targetId: id,
      ...meta,
    });
    return { liked, likeCount: count };
  }

  private async externalAllowed(news: News): Promise<boolean> {
    const setting = await this.prisma.adminSetting.findUnique({ where: { key: 'news.share.external' } });
    const value = (setting?.value ?? null) as { allowedCategories?: string[] } | null;
    const allowed = value?.allowedCategories ?? NEWS_CATEGORY_CODES.filter((code) => code !== 'notice');
    return allowed.includes(news.category as (typeof NEWS_CATEGORY_CODES)[number]);
  }

  private webBase(): string {
    return (process.env.WEB_ORIGIN ?? 'http://localhost:5173').split(',')[0].replace(/\/$/, '');
  }

  async share(id: string, dto: NewsShareDto, user: JwtPayload, meta: RequestContext) {
    const news = await this.findVisibleOrThrow(id);
    if (dto.channel !== 'external') {
      return {
        shareUrl: `${this.webBase()}/news/${id}`,
        title: news.title,
        summary: news.summary ?? '',
        coverUrl: news.coverKey ? this.storage.publicUrl(news.coverKey) : null,
      };
    }
    if (!this.hasManage(user)) {
      throw new DomainError('FORBIDDEN_ROLE', '没有生成外部分享链接的权限', undefined, 403);
    }
    if (!(await this.externalAllowed(news))) {
      throw new DomainError('FORBIDDEN_ROLE', '该分类不可外部分享', { code: 'SHARE_FORBIDDEN' }, 403);
    }
    const days = dto.expiresInDays ?? 7;
    const token = newShareToken();
    const expiresAt = new Date(Date.now() + days * 86_400_000);
    const link = await this.prisma.newsShareLink.create({
      data: {
        newsId: id,
        token: hashToken(token),
        channel: 'external',
        createdBy: user.sub,
        expiresAt,
      },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.share.external.create',
      targetType: 'news',
      targetId: id,
      after: { shareId: link.id, expiresAt },
      ...meta,
    });
    return { shareId: link.id, shareUrl: `${this.webBase()}/s/${token}`, expiresAt: expiresAt.toISOString() };
  }

  async revokeShareLink(id: string, shareId: string, user: JwtPayload, meta: RequestContext): Promise<void> {
    const news = await this.prisma.news.findUnique({ where: { id } });
    if (!news) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    const link = await this.prisma.newsShareLink.findFirst({ where: { id: shareId, newsId: id } });
    if (!link) throw new DomainError('NOT_FOUND', '分享链接不存在', { shareId }, 404);
    if (link.createdBy !== user.sub && user.role !== 'admin') {
      throw new DomainError('FORBIDDEN_ROLE', '只能撤销自己创建的分享链接', undefined, 403);
    }
    if (!link.revokedAt) {
      await this.prisma.newsShareLink.update({ where: { id: shareId }, data: { revokedAt: new Date() } });
      await this.audit.record({
        actorId: user.sub,
        action: 'news.share.external.revoke',
        targetType: 'news',
        targetId: id,
        before: { shareId },
        ...meta,
      });
    }
  }

  async shared(token: string) {
    const link = await this.prisma.newsShareLink.findUnique({ where: { token: hashToken(token) } });
    if (!link) throw new DomainError('NOT_FOUND', '链接无效', { code: 'SHARE_LINK_NOT_FOUND' }, 404);
    if (link.revokedAt) throw new DomainError('CONFLICT_VERSION', '链接已失效', { code: 'SHARE_LINK_REVOKED' }, 410);
    if (shareLinkExpired(link)) throw new DomainError('CONFLICT_VERSION', '链接已过期', { code: 'SHARE_LINK_EXPIRED' }, 410);
    const news = await this.prisma.news.findFirst({ where: { id: link.newsId, ...this.visibleWhere() } });
    if (!news) throw new DomainError('CONFLICT_VERSION', '链接已失效', { code: 'SHARE_LINK_REVOKED' }, 410);
    const authorMap = await this.authors([news.authorId]);
    const author = authorFrom(authorMap.get(news.authorId), news.authorId);
    return {
      title: news.title,
      summary: news.summary ?? '',
      body: await this.hydrateBody(news.body as unknown as NewsBlock[]),
      coverUrl: news.coverKey ? this.storage.publicUrl(news.coverKey) : null,
      author: { name: author.name, dept: author.dept },
      publishedAt: iso(news.publishedAt),
      issueNo: null,
      expiresAt: iso(link.expiresAt),
    };
  }

  // ---------- 管理 ----------

  async manageList(query: NewsManageQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit, 20, 50);
    const cursor = decodeCursor<ManageCursor>(query.cursor);
    const now = new Date();
    const status = query.status ?? 'all';
    if (status === 'deleted' && !(user.permissions ?? []).includes('news.delete' as Permission)) {
      throw new DomainError('FORBIDDEN_ROLE', '没有查看已删除内容的权限', undefined, 403);
    }
    const base: Prisma.NewsWhereInput = {};
    if (query.category && query.category !== 'all') {
      const category = normalizeCategory(query.category);
      if (!category) throw new DomainError('VALIDATION_FAILED', '分类不可用', { code: 'NEWS_INVALID_CATEGORY' }, 422);
      base.category = category;
    }
    if (query.q) base.OR = [{ title: { contains: query.q, mode: 'insensitive' } }, { summary: { contains: query.q, mode: 'insensitive' } }];

    const statusWhere = (key: string): Prisma.NewsWhereInput => {
      switch (key) {
        case 'draft':
          return { status: 'draft', deletedAt: null };
        case 'published':
          return { status: 'published', deletedAt: null, publishedAt: { lte: now } };
        case 'scheduled':
          return { status: 'published', deletedAt: null, publishedAt: { gt: now } };
        case 'archived':
          return { status: 'archived', deletedAt: null };
        case 'deleted':
          return { deletedAt: { not: null } };
        default:
          return { deletedAt: null };
      }
    };

    const where: Prisma.NewsWhereInput = { ...base, ...statusWhere(status) };
    if (cursor) {
      where.AND = [
        { OR: [{ createdAt: { lt: new Date(cursor.t) } }, { createdAt: new Date(cursor.t), id: { lt: cursor.id } }] },
      ];
    }
    const rows = await this.prisma.news.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    const head = await this.headline();
    const authorMap = await this.authors(items.map((n) => n.authorId));
    const likes = await this.likeCounts(items.map((n) => n.id));
    const mapped = items.map((news) =>
      toManageItem(
        news,
        authorFrom(authorMap.get(news.authorId), news.authorId),
        likes.get(news.id) ?? 0,
        head?.id === news.id,
        (key) => this.storage.publicUrl(key),
      ),
    );
    const last = items[items.length - 1];
    const nextCursor = hasMore && last
      ? encodeCursor({ t: last.createdAt.toISOString(), id: last.id } satisfies ManageCursor)
      : null;

    const counts = await Promise.all(
      (['draft', 'published', 'scheduled', 'archived', 'deleted'] as const).map(async (key) => {
        const count = await this.prisma.news.count({ where: { ...base, ...statusWhere(key) } });
        return [key, count] as const;
      }),
    );
    const statusCounts = Object.fromEntries(counts);
    const total = cursor ? undefined : await this.prisma.news.count({ where });
    return { items: mapped, nextCursor, total, statusCounts };
  }

  private async assertPublishable(news: News): Promise<void> {
    const body = validateBody(news.body);
    if (validateTitle(news.title).length < 5) throw new DomainError('VALIDATION_FAILED', '标题需为 5—80 字', undefined, 422);
    if (!news.category) throw new DomainError('VALIDATION_FAILED', '请选择分类', undefined, 422);
    if (plainText(body).length < 20) {
      throw new DomainError('VALIDATION_FAILED', '正文至少 20 字才能发布', { field: 'body' }, 422);
    }
  }

  private index(news: News): void {
    if (news.status !== 'published') return;
    void this.meili.indexDocuments('news', [
      {
        id: news.id,
        title: news.title,
        summary: news.summary ?? '',
        category: news.category,
        tags: news.tags,
        authorId: news.authorId,
        publishedAt: iso(news.publishedAt),
        url: `/news/${news.id}`,
      },
    ]);
  }

  private async removeIndex(id: string): Promise<void> {
    try {
      await this.meili.deleteDocument('news', id);
    } catch {
      /* 索引失败不影响主流程 */
    }
  }

  async create(dto: NewsCreateDto, user: JwtPayload, meta: RequestContext) {
    const title = validateTitle(dto.title);
    const category = normalizeCategory(dto.category);
    if (!category) throw new DomainError('VALIDATION_FAILED', '分类不可用', { code: 'NEWS_INVALID_CATEGORY' }, 422);
    const body = validateBody(dto.body);
    const tags = validateTags(dto.tags ?? []);
    const summary = validateSummary(dto.summary) ?? deriveSummary(body);
    const status = dto.status ?? 'draft';
    if (status === 'published') {
      if (!(user.permissions ?? []).includes('news.publish' as Permission)) {
        throw new DomainError('FORBIDDEN_ROLE', '没有发布权限', undefined, 403);
      }
      if (plainText(body).length < 20) {
        throw new DomainError('VALIDATION_FAILED', '正文至少 20 字才能发布', { field: 'body' }, 422);
      }
    }
    let publishedAt: Date | null = null;
    if (status === 'published') {
      publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : new Date();
      if (Number.isNaN(publishedAt.getTime())) {
        throw new DomainError('VALIDATION_FAILED', '发布时间格式不正确', { field: 'publishedAt' }, 422);
      }
      const delta = publishedAt.getTime() - Date.now();
      if (delta > 0 && (delta < 5 * 60_000 || delta > 365 * 86_400_000)) {
        throw new DomainError('VALIDATION_FAILED', '定时发布需在 5 分钟后至 1 年内', { field: 'publishedAt' }, 422);
      }
    }
    const news = await this.prisma.news.create({
      data: {
        title,
        summary,
        category,
        body: body as never,
        tags,
        coverKey: dto.coverKey ?? null,
        authorId: user.sub,
        status,
        publishedAt,
      },
    });
    if (status === 'published') {
      await this.assertPublishable(news);
    }
    await this.audit.record({
      actorId: user.sub,
      action: 'news.create',
      targetType: 'news',
      targetId: news.id,
      after: { title, category, status },
      ...meta,
    });
    if (status === 'published' && news.publishedAt && news.publishedAt.getTime() <= Date.now()) {
      await this.outbox.publish('news.published', { newsId: news.id, publishedAt: iso(news.publishedAt) }, user.sub);
      this.index(news);
    }
    return { id: news.id, status: news.status, publishedAt: iso(news.publishedAt), updatedAt: news.updatedAt.toISOString() };
  }

  async update(id: string, dto: NewsUpdateDto, ifMatch: string | undefined, user: JwtPayload, meta: RequestContext) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    if (ifMatch) {
      const match = ifMatch.match(/W\/"news-(.+)-(\d+)"$/);
      if (match && Number(match[2]) !== Math.floor(news.updatedAt.getTime() / 1000)) {
        throw new DomainError('CONFLICT_VERSION', '内容已被他人修改，请刷新后重试', undefined, 409);
      }
    }
    const data: Prisma.NewsUpdateInput = {};
    if (dto.title !== undefined) data.title = validateTitle(dto.title);
    if (dto.category !== undefined) {
      const category = normalizeCategory(dto.category);
      if (!category) throw new DomainError('VALIDATION_FAILED', '分类不可用', { code: 'NEWS_INVALID_CATEGORY' }, 422);
      data.category = category;
    }
    if (dto.body !== undefined) {
      const body = validateBody(dto.body);
      data.body = body as never;
      if (dto.summary === undefined && !news.summary) data.summary = deriveSummary(body);
    }
    if (dto.summary !== undefined) data.summary = validateSummary(dto.summary);
    if (dto.tags !== undefined) data.tags = validateTags(dto.tags);
    if (dto.coverKey !== undefined) data.coverKey = dto.coverKey;
    const updated = await this.prisma.news.update({ where: { id }, data, });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.update',
      targetType: 'news',
      targetId: id,
      before: { title: news.title, category: news.category },
      after: { fields: Object.keys(dto) },
      ...meta,
    });
    if (updated.status === 'published') {
      await this.outbox.publish('news.updated', { newsId: id }, user.sub);
      this.index(updated);
    }
    return {
      id: updated.id,
      status: updated.status,
      publishedAt: iso(updated.publishedAt),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async publish(id: string, publishedAtRaw: string | null | undefined, user: JwtPayload, meta: RequestContext) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    if (news.status === 'archived') {
      throw new DomainError('CONFLICT_VERSION', '已下架内容请先恢复再发布', { code: 'NEWS_INVALID_STATE' }, 409);
    }
    await this.assertPublishable(news);
    let publishedAt: Date;
    if (publishedAtRaw === undefined || publishedAtRaw === null) {
      publishedAt =
        news.status === 'published' && news.publishedAt && news.publishedAt.getTime() <= Date.now()
          ? news.publishedAt
          : new Date();
    } else {
      publishedAt = new Date(publishedAtRaw);
      if (Number.isNaN(publishedAt.getTime())) {
        throw new DomainError('VALIDATION_FAILED', '发布时间格式不正确', { field: 'publishedAt' }, 422);
      }
      const delta = publishedAt.getTime() - Date.now();
      if (delta < 5 * 60_000 || delta > 365 * 86_400_000) {
        throw new DomainError('VALIDATION_FAILED', '定时发布需在 5 分钟后至 1 年内', { field: 'publishedAt' }, 422);
      }
    }
    const updated = await this.prisma.news.update({
      where: { id },
      data: { status: 'published', publishedAt, archivedAt: null },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.publish',
      targetType: 'news',
      targetId: id,
      before: { status: news.status, publishedAt: iso(news.publishedAt) },
      after: { status: 'published', publishedAt: iso(publishedAt) },
      ...meta,
    });
    const scheduled = publishedAt.getTime() > Date.now();
    if (!scheduled) {
      await this.outbox.publish('news.published', { newsId: id, publishedAt: iso(publishedAt) }, user.sub);
      this.index(updated);
    }
    return { id, status: updated.status, publishedAt: iso(publishedAt), scheduled };
  }

  async cancelSchedule(id: string, user: JwtPayload, meta: RequestContext) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    if (news.status !== 'published' || !news.publishedAt || news.publishedAt.getTime() <= Date.now()) {
      throw new DomainError('CONFLICT_VERSION', '当前状态不允许取消定时', { code: 'NEWS_INVALID_STATE' }, 409);
    }
    const updated = await this.prisma.news.update({
      where: { id },
      data: { status: 'draft', publishedAt: null },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.cancel-schedule',
      targetType: 'news',
      targetId: id,
      before: { status: news.status, publishedAt: iso(news.publishedAt) },
      after: { status: 'draft' },
      ...meta,
    });
    return { id, status: updated.status, publishedAt: null };
  }

  async archive(id: string, user: JwtPayload, meta: RequestContext) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    if (news.status !== 'published') {
      throw new DomainError('CONFLICT_VERSION', '仅已发布内容可下架', { code: 'NEWS_INVALID_STATE' }, 409);
    }
    const archivedAt = new Date();
    const updated = await this.prisma.news.update({
      where: { id },
      data: { status: 'archived', archivedAt },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.archive',
      targetType: 'news',
      targetId: id,
      before: { status: news.status },
      after: { status: 'archived' },
      ...meta,
    });
    await this.outbox.publish('news.archived', { newsId: id, archivedAt: archivedAt.toISOString() }, user.sub);
    await this.removeIndex(id);
    return { id, status: updated.status, publishedAt: iso(updated.publishedAt), archivedAt: archivedAt.toISOString() };
  }

  async restore(id: string, user: JwtPayload, meta: RequestContext) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) {
      if (!(user.permissions ?? []).includes('news.delete' as Permission)) {
        throw new DomainError('FORBIDDEN_ROLE', '仅管理员可恢复已删除内容', undefined, 403);
      }
      if (Date.now() - news.deletedAt.getTime() > 30 * 86_400_000) {
        throw new DomainError('CONFLICT_VERSION', '删除超过 30 天，无法恢复', { code: 'NEWS_INVALID_STATE' }, 409);
      }
    } else if (news.status !== 'archived') {
      throw new DomainError('CONFLICT_VERSION', '仅归档内容可恢复', { code: 'NEWS_INVALID_STATE' }, 409);
    }
    const updated = await this.prisma.news.update({
      where: { id },
      data: { status: 'draft', deletedAt: null, publishedAt: null, archivedAt: null },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.restore',
      targetType: 'news',
      targetId: id,
      before: { status: news.status, deletedAt: iso(news.deletedAt) },
      after: { status: 'draft' },
      ...meta,
    });
    return { id, status: updated.status, publishedAt: null };
  }

  async remove(id: string, user: JwtPayload, meta: RequestContext): Promise<void> {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) return;
    const updated = await this.prisma.news.update({ where: { id }, data: { deletedAt: new Date() } });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.delete',
      targetType: 'news',
      targetId: id,
      before: { status: news.status, title: news.title },
      ...meta,
    });
    await this.outbox.publish('news.deleted', { newsId: id, deletedAt: iso(updated.deletedAt) }, user.sub);
    await this.removeIndex(id);
  }

  async setPinned(id: string, pinned: boolean, user: JwtPayload, meta: RequestContext) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    if (pinned) {
      if (news.status !== 'published' || !news.publishedAt || news.publishedAt.getTime() > Date.now()) {
        throw new DomainError('CONFLICT_VERSION', '仅已发布内容可置顶', { code: 'NEWS_INVALID_STATE' }, 409);
      }
      if (!news.pinned) {
        const count = await this.prisma.news.count({ where: { pinned: true, ...this.visibleWhere() } });
        if (count >= 3) throw new DomainError('CONFLICT_VERSION', '置顶最多 3 条', { code: 'NEWS_PIN_LIMIT' }, 409);
      }
    }
    const updated = await this.prisma.news.update({ where: { id }, data: { pinned } });
    await this.audit.record({
      actorId: user.sub,
      action: 'news.pin',
      targetType: 'news',
      targetId: id,
      before: { pinned: news.pinned },
      after: { pinned },
      ...meta,
    });
    return { id, pinned: updated.pinned };
  }

  async previewToken(id: string, user: JwtPayload) {
    const news = await this.findAnyOrThrow(id);
    if (news.deletedAt) throw new DomainError('NOT_FOUND', '新闻不存在', { newsId: id }, 404);
    const { token, expiresAt } = issuePreviewToken(id, user.sub);
    return { previewUrl: `/news/${id}?previewToken=${token}`, expiresAt: expiresAt.toISOString() };
  }

  // ---------- 导入 ----------

  async import(file: Buffer | undefined, dryRun: boolean, user: JwtPayload, meta: RequestContext) {
    if (!file || !file.length) throw new DomainError('VALIDATION_FAILED', '请上传 xlsx 文件', undefined, 422);
    if (file.length > 5 * 1024 * 1024) throw new DomainError('VALIDATION_FAILED', '文件超过 5MB', undefined, 422);
    let rows: string[][];
    try {
      rows = parseXlsx(file);
    } catch (error) {
      throw new DomainError('VALIDATION_FAILED', (error as Error).message || '导入文件解析失败', { code: 'NEWS_IMPORT_INVALID' }, 422);
    }
    const errors: Array<{ row: number; field: string; message: string }> = [];
    const preview: Array<Record<string, unknown>> = [];
    const drafts: NewsCreateDto[] = [];
    const header = rows[0] ?? [];
    const indexOf = (label: string) => header.findIndex((cell) => cell.replace(/\s/g, '') === label);
    const cols = {
      title: indexOf('标题'),
      category: indexOf('分类'),
      summary: indexOf('摘要'),
      body: indexOf('正文'),
      tags: indexOf('标签'),
      issueNo: indexOf('期号'),
      coverKey: indexOf('封面Key'),
      publishedAt: indexOf('发布日期'),
      pinned: indexOf('置顶'),
    };
    if (cols.title < 0 || cols.category < 0 || cols.body < 0) {
      throw new DomainError('VALIDATION_FAILED', '模板缺少必填列：标题/分类/正文', { code: 'NEWS_IMPORT_INVALID' }, 422);
    }
    if (rows.length > 201) throw new DomainError('VALIDATION_FAILED', '单次最多导入 200 行', undefined, 422);
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      const rowNo = i + 1;
      const title = (row[cols.title] ?? '').trim();
      const category = normalizeCategory(row[cols.category] ?? '');
      const bodyText = (row[cols.body] ?? '').trim();
      if (!title) continue;
      if (title.length < 5 || title.length > 80) errors.push({ row: rowNo, field: '标题', message: '标题需为 5—80 字' });
      if (!category) errors.push({ row: rowNo, field: '分类', message: '分类不可用' });
      if (!bodyText) errors.push({ row: rowNo, field: '正文', message: '正文不能为空' });
      const tags = (row[cols.tags] ?? '')
        .split(/[、,，;；]/)
        .map((tag) => tag.trim())
        .filter(Boolean);
      if (tags.length > 5) errors.push({ row: rowNo, field: '标签', message: '标签最多 5 个' });
      const issueNo = cols.issueNo >= 0 ? (row[cols.issueNo] ?? '').trim() : '';
      if (tags.includes('半岛半月谈')) {
        const num = Number(issueNo);
        if (!issueNo || !Number.isInteger(num) || num < 1 || num > 999) {
          errors.push({ row: rowNo, field: '期号', message: '带半岛半月谈标签时期号必填且为 1—999' });
        }
      }
      if (!category || title.length < 5 || !bodyText) continue;
      const body: NewsBlock[] = bodyText
        .split(/\n\s*\n/)
        .map((text) => text.trim())
        .filter(Boolean)
        .map((text) => ({ type: 'paragraph', text }));
      drafts.push({
        title,
        category,
        summary: cols.summary >= 0 ? (row[cols.summary] ?? '').trim() : undefined,
        tags,
        coverKey: cols.coverKey >= 0 ? (row[cols.coverKey] ?? '').trim() || null : null,
        body,
        status: 'draft',
        publishedAt: null,
      });
      preview.push({ row: rowNo, title, category, issueNo: issueNo ? Number(issueNo) : null });
    }
    const batchId = `imp_${Date.now()}`;
    if (dryRun) {
      return { batchId, dryRun: true, created: 0, skipped: errors.length, errors, preview };
    }
    let created = 0;
    for (const draft of drafts) {
      try {
        const news = await this.prisma.news.create({
          data: {
            title: draft.title,
            summary: validateSummary(draft.summary) ?? deriveSummary(draft.body as NewsBlock[]),
            category: draft.category,
            body: draft.body as never,
            tags: validateTags(draft.tags ?? []),
            coverKey: draft.coverKey ?? null,
            authorId: user.sub,
            status: 'draft',
          },
        });
        created += 1;
        await this.audit.record({
          actorId: user.sub,
          action: 'news.import.create',
          targetType: 'news',
          targetId: news.id,
          after: { batchId },
          ...meta,
        });
      } catch (error) {
        this.logger.warn(`import row failed: ${(error as Error).message}`);
        errors.push({ row: 0, field: '导入', message: '该行创建失败' });
      }
    }
    await this.audit.record({
      actorId: user.sub,
      action: 'news.import',
      targetType: 'news',
      after: { batchId, created, skipped: errors.length },
      ...meta,
    });
    return { batchId, dryRun: false, created, skipped: errors.length, errors, preview };
  }

  /** 供首页聚合使用：只返回可见摘要。 */
  async listFeed(limit = 6) {
    const rows = await this.prisma.news.findMany({
      where: this.visibleWhere(),
      orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    return this.mapSummaries(rows, null);
  }
}
