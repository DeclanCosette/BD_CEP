import { Injectable } from '@nestjs/common';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import type { Permission } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import { RedisService } from '../../infra/redis.service';
import { StorageService } from '../../infra/storage.service';
import type {
  ArchiveVideoDto,
  CreateVideoDto,
  EndLiveDto,
  PublishVideoDto,
  ReserveVideoDto,
  UpdateVideoDto,
} from './dto';

type VideoRow = {
  id: string;
  kind: string;
  title: string;
  description: string | null;
  hostId: string | null;
  coverKey: string | null;
  streamUrl: string | null;
  playbackUrl: string | null;
  startAt: Date | null;
  endAt: Date | null;
  duration: number | null;
  viewers: number;
  status: string;
  playbackStatus: string;
  transcodeStatus: string;
  reservationCount: number;
  publishedAt: Date | null;
  archivedAt: Date | null;
  version: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
};

export interface Actor {
  userId: string;
  permissions: Permission[];
}

export interface RequestContext {
  ip?: string;
  ua?: string;
  requestId?: string;
}

const VISIBLE_STATUSES = ['scheduled', 'live', 'ended', 'published'];

function isHttpUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:';
  } catch {
    return false;
  }
}

function isValidPlaybackSource(value: string): boolean {
  if (isHttpUrl(value)) return true;
  // 对象存储 key 允许含 /，但不接受 javascript: 等其他协议。
  return !/^[a-z][a-z0-9+.-]*:/i.test(value) && value.includes('/');
}
const TICKET_TTL = 600;
const LIVE_TICKET_MIN_TTL = 600;
const LIVE_TICKET_MAX_TTL = 6 * 60 * 60;
const LIVE_TICKET_TAIL = 10 * 60;

@Injectable()
export class VideosService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly storage: StorageService,
    private readonly redis: RedisService,
  ) {}

  // ---------------- 列表 / 详情 ----------------

  async list(
    actor: Actor,
    query: { kind?: string; cursor?: string; limit?: string; scope?: string },
  ) {
    const manage = actor.permissions.includes('videos.manage');
    const manageScope = query.scope === 'manage';
    if (manageScope && !manage) {
      throw new DomainError('FORBIDDEN_ROLE', '没有访问权限', undefined, 403);
    }

    const kind = query.kind ?? 'all';
    if (!['all', 'live', 'replay', 'upcoming', 'recorded'].includes(kind)) {
      throw new DomainError('VALIDATION_FAILED', '分类参数不合法', { field: 'kind' }, 422);
    }

    const limit = parseLimit(query.limit, 20, 100);
    const cursor = decodeCursor<{ t?: string | null; id?: string }>(query.cursor);
    const now = new Date();

    const where: Record<string, unknown> = { deletedAt: null };
    if (kind !== 'all') where.kind = this.storedKind(kind);
    if (!manageScope) {
      where.status = { in: VISIBLE_STATUSES };
      where.OR = [
        { publishedAt: { lte: now } },
        { publishedAt: null, status: { in: ['published', 'ended', 'live'] } },
      ];
    }

    const orderBy =
      kind === 'upcoming'
        ? [{ startAt: 'asc' as const }, { id: 'asc' as const }]
        : [{ publishedAt: { sort: 'desc' as const, nulls: 'last' as const } }, { id: 'desc' as const }];

    if (cursor?.id) {
      const t = cursor.t ? new Date(cursor.t) : null;
      if (kind === 'upcoming') {
        where.AND = [
          {
            OR: t
              ? [{ startAt: { gt: t } }, { startAt: t, id: { gt: cursor.id } }]
              : [{ startAt: { gt: now } }],
          },
        ];
      } else if (t) {
        where.AND = [
          {
            OR: [
              { publishedAt: { lt: t } },
              { publishedAt: t, id: { lt: cursor.id } },
            ],
          },
        ];
      } else {
        where.AND = [{ publishedAt: null, id: { lt: cursor.id } }];
      }
    }

    const rows = (await this.prisma.video.findMany({
      where: where as never,
      orderBy: orderBy as never,
      take: limit + 1,
    })) as unknown as VideoRow[];

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const last = pageRows[pageRows.length - 1];
    const nextCursor = hasMore && last
      ? encodeCursor({
          t: kind === 'upcoming'
            ? last.startAt?.toISOString() ?? null
            : last.publishedAt?.toISOString() ?? null,
          id: last.id,
        })
      : null;

    let total: number | undefined;
    if (!query.cursor) {
      total = await this.prisma.video.count({ where: where as never });
    }

    const summaries = await this.toSummaries(pageRows, now);
    return pageResult(summaries, nextCursor, total);
  }

  async detail(actor: Actor, id: string) {
    const manage = actor.permissions.includes('videos.manage');
    const video = (await this.prisma.video.findFirst({
      where: { id, deletedAt: null },
    })) as VideoRow | null;
    if (!video) throw this.notFound();
    this.assertVisible(video, manage);

    const [hosts, reservation] = await Promise.all([
      this.directory.usersByIds(video.hostId ? [video.hostId] : []),
      this.prisma.videoReservation.findUnique({
        where: { videoId_userId: { videoId: id, userId: actor.userId } },
      }),
    ]);

    const relatedRows = (await this.prisma.video.findMany({
      where: {
        deletedAt: null,
        kind: video.kind,
        id: { not: id },
        status: { in: VISIBLE_STATUSES },
        OR: [{ publishedAt: { lte: new Date() } }, { publishedAt: null }],
      },
      orderBy: [{ publishedAt: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
      take: 3,
    })) as unknown as VideoRow[];

    const related = await this.toSummaries(relatedRows, new Date());
    const now = new Date();
    return {
      ...this.toSummary(video, hosts, now),
      reservedByMe: !!reservation,
      reservationClosed: this.reservationClosed(video, now),
      updatedAt: video.updatedAt.toISOString(),
      related,
    };
  }

  // ---------------- 预约 ----------------

  async reserve(actor: Actor, id: string, dto: ReserveVideoDto, meta: RequestContext) {
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();
    if (video.status === 'archived') {
      throw new DomainError('VIDEO_NOT_RESERVABLE', '视频已下架，无法预约', { reason: 'archived' }, 409);
    }
    if (!['upcoming', 'live'].includes(video.kind)) {
      throw new DomainError('VIDEO_NOT_RESERVABLE', '该视频不支持预约', { reason: 'kind' }, 409);
    }
    if (!video.startAt) {
      throw new DomainError('VIDEO_NOT_RESERVABLE', '该视频尚未安排开播时间', { reason: 'start_at_missing' }, 409);
    }
    const now = new Date();
    if (video.startAt.getTime() <= now.getTime()) {
      throw new DomainError('VIDEO_NOT_RESERVABLE', '视频已开始，无法预约', { reason: 'already_started' }, 409);
    }
    if (!['draft', 'scheduled', 'published'].includes(video.status)) {
      throw new DomainError('VIDEO_NOT_RESERVABLE', '当前状态无法预约', { reason: 'invalid_state' }, 409);
    }

    const existing = await this.prisma.videoReservation.findUnique({
      where: { videoId_userId: { videoId: id, userId: actor.userId } },
    });
    if (existing) {
      return {
        statusCode: 200,
        body: {
          videoId: id,
          reserved: true,
          reservationCount: video.reservationCount,
          reservedAt: existing.createdAt.toISOString(),
        },
      };
    }

    try {
      const [, updated] = await this.prisma.$transaction([
        this.prisma.videoReservation.create({ data: { videoId: id, userId: actor.userId } }),
        this.prisma.video.update({
          where: { id },
          data: { reservationCount: { increment: 1 } },
          select: { reservationCount: true },
        }),
      ]);
      await this.outbox.publish(
        'video.reservation.created',
        { videoId: id, userId: actor.userId, source: dto.source ?? 'detail' },
        actor.userId,
      );
      await this.audit.record({
        actorId: actor.userId,
        action: 'video.reservation.created',
        targetType: 'video',
        targetId: id,
        after: { source: dto.source ?? 'detail' },
        ...meta,
      });
      return {
        statusCode: 201,
        body: {
          videoId: id,
          reserved: true,
          reservationCount: updated.reservationCount,
          reservedAt: new Date().toISOString(),
        },
      };
    } catch (error) {
      // 并发重复预约：唯一约束是最终防线，回退为幂等成功。
      if (this.isUniqueViolation(error)) {
        const [again, fresh] = await Promise.all([
          this.prisma.videoReservation.findUnique({
            where: { videoId_userId: { videoId: id, userId: actor.userId } },
          }),
          this.prisma.video.findUnique({ where: { id }, select: { reservationCount: true } }),
        ]);
        return {
          statusCode: 200,
          body: {
            videoId: id,
            reserved: true,
            reservationCount: fresh?.reservationCount ?? video.reservationCount,
            reservedAt: again?.createdAt.toISOString() ?? null,
          },
        };
      }
      throw error;
    }
  }

  async cancelReserve(actor: Actor, id: string, meta: RequestContext): Promise<void> {
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();
    if (video.status === 'archived') {
      throw new DomainError('VIDEO_NOT_RESERVABLE', '视频已下架，无法变更预约', { reason: 'archived' }, 409);
    }

    const existing = await this.prisma.videoReservation.findUnique({
      where: { videoId_userId: { videoId: id, userId: actor.userId } },
    });
    if (!existing) return;

    await this.prisma.$transaction([
      this.prisma.videoReservation.delete({ where: { id: existing.id } }),
      this.prisma.video.update({
        where: { id },
        data: { reservationCount: { decrement: 1 } },
      }),
    ]);
    await this.outbox.publish('video.reservation.cancelled', { videoId: id, userId: actor.userId }, actor.userId);
    await this.audit.record({
      actorId: actor.userId,
      action: 'video.reservation.cancelled',
      targetType: 'video',
      targetId: id,
      ...meta,
    });
  }

  // ---------------- 播放票据 ----------------

  async playbackTicket(actor: Actor, id: string) {
    const manage = actor.permissions.includes('videos.manage');
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();
    this.assertVisible(video, manage);

    const now = Date.now();
    let exp: number;
    if (video.kind === 'live') {
      if (video.status !== 'live') {
        const ended = video.status === 'ended' || video.status === 'archived';
        throw new DomainError(
          'VIDEO_NOT_PLAYABLE',
          ended ? '直播已结束' : '直播尚未开始',
          { reason: ended ? 'live_ended' : 'live_not_started' },
          409,
        );
      }
      if (!video.startAt || video.startAt.getTime() > now) {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '直播尚未开始', { reason: 'live_not_started' }, 409);
      }
      if (!video.endAt || video.endAt.getTime() <= now) {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '直播已结束', { reason: 'live_ended' }, 409);
      }
      if (!video.streamUrl) {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '直播源暂不可用', { reason: 'live_source_missing' }, 409);
      }
      const liveTtl = Math.min(
        LIVE_TICKET_MAX_TTL,
        Math.max(LIVE_TICKET_MIN_TTL, Math.ceil((video.endAt.getTime() - now) / 1000) + LIVE_TICKET_TAIL),
      );
      exp = now + liveTtl * 1000;
    } else {
      if (video.kind !== 'recorded') {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '预告尚未开始，暂无回放', { reason: 'not_started' }, 409);
      }
      if (!['ended', 'published'].includes(video.status)) {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '视频尚未发布', { reason: 'not_published' }, 409);
      }
      if (!video.playbackUrl) {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '视频正在转码，请稍后再试', { reason: 'no_source' }, 409);
      }
      if (video.playbackStatus !== 'ready') {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '视频正在转码，请稍后再试', {
          reason: video.playbackStatus === 'failed' ? 'transcode_failed' : 'transcoding',
        }, 409);
      }
      exp = now + TICKET_TTL * 1000;
    }

    const cacheKey = `videos:ticket:${actor.userId}:${id}:${video.kind}`;
    const cached = await this.redis.get(cacheKey);
    if (cached) {
      try {
        const parsed = JSON.parse(cached) as { ticketId: string; url: string; exp: number };
        if (parsed.exp > Date.now() + 60_000) {
          return this.ticketBody(id, parsed.ticketId, parsed.url, parsed.exp);
        }
      } catch {
        /* 忽略损坏缓存 */
      }
    }

    const ticketId = `tkt_${randomUUID().replace(/-/g, '').slice(0, 20).toUpperCase()}`;
    let url: string;
    try {
      url =
        video.kind === 'live'
          ? await this.signLiveUrl(video, actor.userId, exp)
          : await this.signPlaybackUrl(video.playbackUrl as string, video.id, actor.userId, exp);
    } catch (error) {
      if (error instanceof DomainError) throw error;
      throw new DomainError('UPSTREAM_UNAVAILABLE', '播放签名服务暂不可用', undefined, 503);
    }
    const cacheTtl = video.kind === 'live' ? Math.min(60, Math.floor((exp - Date.now()) / 1000)) : TICKET_TTL;
    await this.redis.set(cacheKey, JSON.stringify({ ticketId, url, exp }), Math.max(1, cacheTtl));
    return this.ticketBody(id, ticketId, url, exp);
  }

  private ticketBody(videoId: string, ticketId: string, playbackUrl: string, exp: number) {
    return {
      ticketId,
      videoId,
      playbackUrl,
      expiresAt: new Date(exp).toISOString(),
      expiresInSeconds: Math.max(1, Math.round((exp - Date.now()) / 1000)),
      quality: 'auto',
    };
  }

  private async signPlaybackUrl(
    source: string,
    videoId: string,
    userId: string,
    exp: number,
  ): Promise<string> {
    if (!/^https?:\/\//i.test(source)) {
      return this.storage.presignGet(source, TICKET_TTL);
    }
    return this.appendAppSignature(source, videoId, userId, exp);
  }

  private async signLiveUrl(video: VideoRow, userId: string, exp: number): Promise<string> {
    const source = video.streamUrl as string;
    if (!/^https?:\/\//i.test(source)) {
      return this.storage.presignGet(source, Math.max(1, Math.floor((exp - Date.now()) / 1000)));
    }
    const cssKey = process.env.TENCENT_CSS_KEY;
    if (cssKey) {
      const url = new URL(source);
      // 腾讯云 CSS 的 StreamName 是路径最后一段的流名，不含 live/ 前缀与 .flv 后缀。
      const segment = url.pathname.split('/').filter(Boolean).pop() ?? '';
      const streamName = segment.replace(/\.(flv|m3u8|mp4)$/i, '');
      if (!streamName) {
        throw new DomainError('VALIDATION_FAILED', '直播播放地址缺少流名称', { field: 'streamUrl' }, 422);
      }
      const txTime = Math.floor(exp / 1000).toString(16).toUpperCase();
      const txSecret = createHash('md5')
        .update(`${cssKey}${streamName}${txTime}`)
        .digest('hex');
      url.searchParams.set('txTime', txTime);
      url.searchParams.set('txSecret', txSecret);
      return url.toString();
    }
    return this.appendAppSignature(source, video.id, userId, exp);
  }

  private appendAppSignature(source: string, videoId: string, userId: string, exp: number): string {
    const secret = process.env.VIDEO_SIGN_SECRET ?? process.env.JWT_SECRET ?? 'dev-video-sign';
    const sign = createHmac('sha256', secret)
      .update(`${videoId}:${userId}:${exp}`)
      .digest('hex')
      .slice(0, 32);
    const joiner = source.includes('?') ? '&' : '?';
    return `${source}${joiner}t=${Math.floor(exp / 1000)}&sign=${sign}&uid=${encodeURIComponent(userId)}`;
  }

  // ---------------- 管理端写 ----------------

  async create(actor: Actor, dto: CreateVideoDto, meta: RequestContext) {
    const now = new Date();
    const stored = this.storedKind(dto.kind);
    const startAt = dto.startAt ? new Date(dto.startAt) : null;
    const endAt = dto.endAt ? new Date(dto.endAt) : null;

    if (stored === 'upcoming') {
      if (!startAt || startAt.getTime() <= now.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '预告必须填写未来的开播时间', { field: 'startAt' }, 422);
      }
    }
    if (stored === 'live') {
      if (!startAt || startAt.getTime() <= now.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '直播必须填写未来的开播时间', { field: 'startAt' }, 422);
      }
      if (!endAt || endAt.getTime() <= startAt.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '直播需要填写晚于开播时间的结束时间', { field: 'endAt' }, 422);
      }
      if (dto.streamUrl && !isHttpUrl(dto.streamUrl)) {
        throw new DomainError('VALIDATION_FAILED', '直播播放地址必须是 HTTP(S) 地址', { field: 'streamUrl' }, 422);
      }
    } else if (startAt && endAt && endAt.getTime() <= startAt.getTime()) {
      throw new DomainError('VALIDATION_FAILED', '结束时间必须晚于开始时间', { field: 'endAt' }, 422);
    }
    if (dto.playbackUrl && !isValidPlaybackSource(dto.playbackUrl)) {
      throw new DomainError('VALIDATION_FAILED', '播放地址格式不正确', { field: 'playbackUrl' }, 422);
    }
    if (stored === 'recorded' && !dto.playbackUrl && !dto.vodFileId) {
      throw new DomainError('VALIDATION_FAILED', '回放需要提供播放地址或 VOD 文件 ID', { field: 'playbackUrl' }, 422);
    }
    if (dto.hostId) {
      const host = await this.directory.userSummary(dto.hostId);
      if (!host) {
        throw new DomainError('VALIDATION_FAILED', '主播不存在或已离职', { field: 'hostId' }, 422);
      }
    }

    const ready = !!dto.playbackUrl;
    const video = (await this.prisma.video.create({
      data: {
        kind: stored,
        title: dto.title.trim(),
        description: dto.description?.trim() ?? '',
        hostId: dto.hostId ?? null,
        coverKey: dto.coverKey ?? null,
        playbackUrl: dto.playbackUrl ?? null,
        streamUrl: dto.streamUrl ?? null,
        startAt,
        endAt,
        duration: dto.durationSeconds ?? null,
        status: 'draft',
        playbackStatus: ready ? 'ready' : dto.vodFileId ? 'processing' : 'none',
        transcodeStatus: ready ? 'success' : dto.vodFileId ? 'submitted' : 'none',
      },
    })) as VideoRow;

    await this.outbox.publish(
      'video.created',
      { videoId: video.id, kind: this.outputKind(video.kind) },
      actor.userId,
    );
    await this.audit.record({
      actorId: actor.userId,
      action: 'video.created',
      targetType: 'video',
      targetId: video.id,
      after: { title: video.title, kind: this.outputKind(video.kind), status: video.status },
      ...meta,
    });

    return {
      id: video.id,
      kind: this.outputKind(video.kind),
      status: video.status,
      title: video.title,
      playbackStatus: video.playbackStatus,
      transcodeStatus: video.transcodeStatus,
      createdAt: video.createdAt.toISOString(),
      updatedAt: video.updatedAt.toISOString(),
    };
  }

  async update(
    actor: Actor,
    id: string,
    dto: UpdateVideoDto,
    ifMatch: string | undefined,
    meta: RequestContext,
  ) {
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();
    if (video.status === 'archived') {
      throw new DomainError('CONFLICT_VERSION', '已归档视频不可编辑，请先恢复', { reason: 'archived' }, 409);
    }
    this.assertIfMatch(ifMatch, video);

    const nextStartAt =
      dto.startAt !== undefined ? (dto.startAt ? new Date(dto.startAt) : null) : video.startAt;
    const nextEndAt =
      dto.endAt !== undefined ? (dto.endAt ? new Date(dto.endAt) : null) : video.endAt;
    if (nextStartAt && nextEndAt && nextEndAt.getTime() <= nextStartAt.getTime()) {
      throw new DomainError('VALIDATION_FAILED', '结束时间必须晚于开始时间', { field: 'endAt' }, 422);
    }
    if (dto.streamUrl && !isHttpUrl(dto.streamUrl)) {
      throw new DomainError('VALIDATION_FAILED', '直播播放地址必须是 HTTP(S) 地址', { field: 'streamUrl' }, 422);
    }
    if (dto.playbackUrl && !isValidPlaybackSource(dto.playbackUrl)) {
      throw new DomainError('VALIDATION_FAILED', '播放地址格式不正确', { field: 'playbackUrl' }, 422);
    }

    const data: Record<string, unknown> = { version: { increment: 1 } };
    if (dto.title !== undefined) data.title = dto.title.trim();
    if (dto.description !== undefined) data.description = dto.description.trim();
    if (dto.hostId !== undefined) {
      const host = await this.directory.userSummary(dto.hostId);
      if (!host) throw new DomainError('VALIDATION_FAILED', '主播不存在或已离职', { field: 'hostId' }, 422);
      data.hostId = dto.hostId;
    }
    if (dto.coverKey !== undefined) data.coverKey = dto.coverKey;
    if (dto.startAt !== undefined) data.startAt = nextStartAt;
    if (dto.endAt !== undefined) data.endAt = nextEndAt;
    if (dto.streamUrl !== undefined) data.streamUrl = dto.streamUrl || null;
    if (dto.durationSeconds !== undefined) data.duration = dto.durationSeconds;
    if (dto.playbackUrl !== undefined) {
      data.playbackUrl = dto.playbackUrl;
      data.playbackStatus = dto.playbackUrl ? 'ready' : 'none';
      data.transcodeStatus = dto.playbackUrl ? 'success' : 'none';
    } else if (dto.vodFileId !== undefined) {
      data.playbackStatus = 'processing';
      data.transcodeStatus = 'submitted';
    }

    const updated = (await this.prisma.video.update({
      where: { id },
      data: data as never,
    })) as VideoRow;
    await this.outbox.publish(
      'video.updated',
      { videoId: id, kind: this.outputKind(updated.kind) },
      actor.userId,
    );
    if (['ended', 'published'].includes(updated.status)) {
      await this.outbox.publish(
        'search.reindex',
        { type: 'videos', id, action: 'upsert' },
        actor.userId,
      );
    }
    await this.audit.record({
      actorId: actor.userId,
      action: 'video.updated',
      targetType: 'video',
      targetId: id,
      before: { title: video.title, status: video.status },
      after: { title: updated.title, status: updated.status },
      ...meta,
    });

    return {
      id: updated.id,
      kind: this.outputKind(updated.kind),
      status: this.outputStatus(updated.status),
      title: updated.title,
      playbackStatus: updated.playbackStatus,
      transcodeStatus: updated.transcodeStatus,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async publish(actor: Actor, id: string, dto: PublishVideoDto, meta: RequestContext) {
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();

    if (video.status !== 'draft') {
      throw new DomainError('CONFLICT_VERSION', '只有草稿可以发布', { reason: 'invalid_state', status: video.status }, 409);
    }

    const now = new Date();
    let publishedAt = dto.publishedAt ? new Date(dto.publishedAt) : now;
    if (publishedAt.getTime() < now.getTime() - 60_000) {
      throw new DomainError('VALIDATION_FAILED', '发布时间不能早于当前时间', { field: 'publishedAt' }, 422);
    }

    const kind = this.outputKind(video.kind);
    let nextStatus: string;
    if (kind === 'live') {
      if (!video.startAt || !video.endAt || video.endAt.getTime() <= video.startAt.getTime()) {
        throw new DomainError(
          'VALIDATION_FAILED',
          '直播需要完整的开始/结束时间，且结束晚于开始',
          { field: 'endAt' },
          422,
        );
      }
      if (video.endAt.getTime() <= now.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '直播结束时间已过，无法发布', { field: 'endAt' }, 422);
      }
      if (!video.streamUrl || !isHttpUrl(video.streamUrl)) {
        throw new DomainError('VALIDATION_FAILED', '直播需要配置 HTTP(S) FLV 播放地址', { field: 'streamUrl' }, 422);
      }
      if (dto.publishedAt && new Date(dto.publishedAt).getTime() > video.startAt.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '发布时间不能晚于开播时间', { field: 'publishedAt' }, 422);
      }
      nextStatus = 'scheduled';
    } else if (kind === 'upcoming') {
      if (!video.startAt || video.startAt.getTime() <= now.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '预告的开播时间必须晚于当前时间', { field: 'startAt' }, 422);
      }
      nextStatus = 'scheduled';
    } else {
      if (video.playbackStatus !== 'ready' || !video.playbackUrl) {
        throw new DomainError('VIDEO_NOT_PLAYABLE', '视频正在转码，暂时无法发布', { reason: 'transcoding' }, 409);
      }
      nextStatus = 'ended';
    }

    if (publishedAt.getTime() > now.getTime() + 60_000) {
      // 定时发布：保留未来发布时间，由列表的 publishedAt <= now 过滤兜底。
      publishedAt = new Date(dto.publishedAt as string);
    } else {
      publishedAt = now;
    }
    if (
      kind === 'live' &&
      publishedAt.getTime() <= now.getTime() &&
      video.startAt &&
      video.startAt.getTime() <= now.getTime()
    ) {
      nextStatus = 'live';
    }

    const updated = (await this.prisma.video.update({
      where: { id },
      data: { status: nextStatus, publishedAt, version: { increment: 1 } },
    })) as VideoRow;

    await this.outbox.publish(
      'video.published',
      { videoId: id, kind, publishedAt: publishedAt.toISOString() },
      actor.userId,
    );
    await this.outbox.publish('search.reindex', { type: 'videos', id, action: 'upsert' }, actor.userId);
    await this.audit.record({
      actorId: actor.userId,
      action: 'video.published',
      targetType: 'video',
      targetId: id,
      before: { status: video.status },
      after: { status: nextStatus, publishedAt: publishedAt.toISOString() },
      ...meta,
    });

    return {
      id,
      kind,
      status: this.outputStatus(updated.status),
      publishedAt: publishedAt.toISOString(),
      playbackStatus: updated.playbackStatus,
      scheduled: publishedAt.getTime() > now.getTime(),
    };
  }

  async endLive(actor: Actor, id: string, dto: EndLiveDto, meta: RequestContext) {
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();

    if (video.kind === 'recorded' && video.status === 'ended' && video.endAt) {
      const playable = video.playbackStatus === 'ready' && !!video.playbackUrl;
      return {
        id,
        kind: 'replay' as const,
        status: 'ended',
        endedAt: video.endAt.toISOString(),
        playable,
        playbackStatus: video.playbackStatus,
        durationSeconds: video.duration,
      };
    }
    if (video.kind !== 'live' || video.status !== 'live') {
      throw new DomainError('VIDEO_INVALID_STATE', '只有进行中的直播可以结束', undefined, 409);
    }

    const playbackUrl =
      dto.playbackUrl !== undefined ? dto.playbackUrl?.trim() || null : video.playbackUrl;
    if (playbackUrl && !isValidPlaybackSource(playbackUrl)) {
      throw new DomainError('VALIDATION_FAILED', '回放地址格式不正确', { field: 'playbackUrl' }, 422);
    }

    const endedAt = new Date();
    const playbackStatus = playbackUrl ? 'ready' : 'processing';
    const transcodeStatus = playbackUrl ? 'success' : 'processing';
    const duration = video.startAt
      ? Math.min(86400, Math.max(1, Math.round((endedAt.getTime() - video.startAt.getTime()) / 1000)))
      : video.duration;
    const updated = (await this.prisma.video.update({
      where: { id },
      data: {
        kind: 'recorded',
        status: 'ended',
        endAt: endedAt,
        streamUrl: null,
        playbackUrl,
        playbackStatus,
        transcodeStatus,
        duration,
        publishedAt: video.publishedAt ?? endedAt,
        version: { increment: 1 },
      },
    })) as VideoRow;

    await this.outbox.publish(
      'video.live.ended',
      { videoId: id, endedAt: endedAt.toISOString(), reason: 'manual', actorId: actor.userId },
      actor.userId,
    );
    await this.outbox.publish('search.reindex', { type: 'videos', id, action: 'upsert' }, actor.userId);
    await this.audit.record({
      actorId: actor.userId,
      action: 'video.live.ended',
      targetType: 'video',
      targetId: id,
      before: { kind: video.kind, status: video.status },
      after: {
        kind: 'recorded',
        status: 'ended',
        endedAt: endedAt.toISOString(),
        playbackStatus,
        reason: 'manual',
      },
      ...meta,
    });

    return {
      id,
      kind: 'replay' as const,
      status: 'ended',
      endedAt: endedAt.toISOString(),
      playable: playbackStatus === 'ready',
      playbackStatus: updated.playbackStatus,
      durationSeconds: updated.duration,
    };
  }

  async archive(actor: Actor, id: string, dto: ArchiveVideoDto, meta: RequestContext) {
    const video = (await this.prisma.video.findFirst({ where: { id, deletedAt: null } })) as VideoRow | null;
    if (!video) throw this.notFound();
    if (video.status === 'draft') {
      throw new DomainError('CONFLICT_VERSION', '草稿不能归档，请直接删除草稿', { reason: 'draft' }, 409);
    }
    if (video.status === 'archived') {
      return {
        id,
        status: 'archived',
        archivedAt: (video.archivedAt ?? video.updatedAt).toISOString(),
      };
    }

    const now = new Date();
    await this.prisma.video.update({
      where: { id },
      data: { status: 'archived', archivedAt: now, version: { increment: 1 } },
    });

    const reservations = await this.prisma.videoReservation.findMany({
      where: { videoId: id },
      select: { userId: true },
    });
    if (reservations.length) {
      await this.prisma.notification.createMany({
        data: reservations.map((r) => ({
          userId: r.userId,
          type: 'system.notice',
          title: '预告已取消',
          body: `「${video.title}」的预告已取消，给你带来不便，敬请谅解。`,
          link: '/videos',
          dedupeKey: `video.archived:${id}:${r.userId}`,
        })),
        skipDuplicates: true,
      });
    }

    await this.outbox.publish(
      'video.archived',
      { videoId: id, reason: dto.reason },
      actor.userId,
    );
    await this.outbox.publish('search.reindex', { type: 'videos', id, action: 'delete' }, actor.userId);
    await this.audit.record({
      actorId: actor.userId,
      action: 'video.archived',
      targetType: 'video',
      targetId: id,
      before: { status: video.status },
      after: { status: 'archived', reason: dto.reason },
      ...meta,
    });

    return { id, status: 'archived', archivedAt: now.toISOString() };
  }

  // ---------------- 映射与工具 ----------------

  private async toSummaries(rows: VideoRow[], now: Date) {
    const hostIds = rows.map((r) => r.hostId).filter((v): v is string => !!v);
    const hosts = await this.directory.usersByIds(hostIds);
    return rows.map((row) => this.toSummary(row, hosts, now));
  }

  private toSummary(
    row: VideoRow,
    hosts: Map<string, { name: string; deptName: string | null; avatarKey: string | null }>,
    now: Date,
  ) {
    const host = row.hostId ? hosts.get(row.hostId) : undefined;
    const kind = this.outputKind(row.kind);
    const liveNow =
      kind === 'live' &&
      row.status === 'live' &&
      !!row.streamUrl &&
      !!row.startAt &&
      row.startAt.getTime() <= now.getTime() &&
      !!row.endAt &&
      row.endAt.getTime() > now.getTime() &&
      (!row.publishedAt || row.publishedAt.getTime() <= now.getTime());
    return {
      id: row.id,
      kind,
      status: this.outputStatus(row.status),
      title: row.title,
      description: row.description ?? '',
      host: {
        id: row.hostId ?? '',
        name: host?.name ?? '半岛医疗',
        dept: host?.deptName ?? '',
        avatarUrl: host?.avatarKey ? this.storage.publicUrl(host.avatarKey) : null,
      },
      coverUrl: row.coverKey ? this.storage.publicUrl(row.coverKey) : null,
      durationSeconds: row.duration,
      startAt: row.startAt?.toISOString() ?? null,
      endAt: row.endAt?.toISOString() ?? null,
      viewerCount: row.viewers,
      reservationCount: row.reservationCount,
      playable:
        liveNow ||
        (kind === 'replay' &&
          ['ended', 'published'].includes(row.status) &&
          row.playbackStatus === 'ready' &&
          !!row.playbackUrl),
      playbackStatus: kind === 'live' ? (liveNow ? 'ready' : 'none') : row.playbackStatus,
      publishedAt: row.publishedAt?.toISOString() ?? null,
    };
  }

  private assertVisible(video: VideoRow, manage: boolean): void {
    if (manage) return;
    if (video.status === 'archived' || video.status === 'draft') throw this.notFound();
    if (!VISIBLE_STATUSES.includes(video.status)) throw this.notFound();
    if (video.publishedAt && video.publishedAt.getTime() > Date.now()) throw this.notFound();
  }

  private reservationClosed(video: VideoRow, now: Date): boolean {
    if (['live', 'ended', 'archived', 'published'].includes(video.status)) return true;
    return !!video.startAt && video.startAt.getTime() <= now.getTime();
  }

  private storedKind(kind: string): string {
    if (kind === 'replay' || kind === 'recorded') return 'recorded';
    return kind;
  }

  private outputKind(kind: string): 'live' | 'replay' | 'upcoming' {
    if (kind === 'recorded' || kind === 'replay') return 'replay';
    if (kind === 'live') return 'live';
    return 'upcoming';
  }

  private outputStatus(status: string): string {
    return status === 'published' ? 'ended' : status;
  }

  private assertIfMatch(ifMatch: string | undefined, video: VideoRow): void {
    if (!ifMatch) return;
    const match = /(\d{9,13})\s*"?\s*$/.exec(ifMatch);
    if (!match) return;
    const expected = Number(match[1]);
    const updatedMs = video.updatedAt.getTime();
    const updatedSec = Math.floor(updatedMs / 1000);
    const ok = expected === updatedMs || expected === updatedSec || Math.abs(expected - updatedSec) <= 1;
    if (!ok) {
      throw new DomainError('CONFLICT_VERSION', '内容已被他人修改，请刷新后重试', undefined, 409);
    }
  }

  private isUniqueViolation(error: unknown): boolean {
    return (error as { code?: string })?.code === 'P2002';
  }

  private notFound(): DomainError {
    return new DomainError('VIDEO_NOT_FOUND', '找不到这个视频', undefined, 404);
  }
}
