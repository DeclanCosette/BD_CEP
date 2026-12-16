import { Injectable, Logger } from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { JwtPayload } from '../../common/request-types';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, parseLimit } from '../../common/pagination';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import {
  AdminLedgerQueryDto,
  AdminRankingQueryDto,
  CreateAdjustmentDto,
  DecideAdjustmentDto,
  LedgerQueryDto,
  UpdatePointsRulesDto,
} from './dto';

const DEFAULT_DAILY_CAP = 100;
const PRIVACY_THRESHOLD = 5;
const RANKING_WINDOW = 90;
const TOP_PERSONAL = 10;
const TOP_DEPARTMENTS = 5;

const LABELS: Record<string, string> = {
  forum_post_published: '发帖',
  forum_comment_created: '评论',
  qa_answer: '回答',
  qa_answer_accepted: '回答被采纳',
  qa_question_created: '提问',
  card_sent: '送出点赞卡',
  card_received: '收到点赞卡',
  activity_attended: '参加活动',
  poll_vote_cast: '投票',
  game_completed: '完成闯关',
  manual_adjustment: '手工调整',
};

const SOURCES: Record<string, string> = {
  forum_post_published: 'forum',
  forum_comment_created: 'forum',
  qa_answer: 'qa',
  qa_answer_accepted: 'qa',
  qa_question_created: 'qa',
  card_sent: 'cards',
  card_received: 'cards',
  activity_attended: 'clubs',
  poll_vote_cast: 'polls',
  game_completed: 'game',
  manual_adjustment: 'admin',
};

const DEFAULT_RULES: Array<{ eventType: string; points: number; dailyCap: number }> = [
  { eventType: 'forum_post_published', points: 5, dailyCap: 20 },
  { eventType: 'forum_comment_created', points: 2, dailyCap: 20 },
  { eventType: 'qa_answer', points: 3, dailyCap: 15 },
  { eventType: 'qa_answer_accepted', points: 10, dailyCap: 30 },
  { eventType: 'qa_question_created', points: 2, dailyCap: 10 },
  { eventType: 'card_sent', points: 2, dailyCap: 20 },
  { eventType: 'card_received', points: 2, dailyCap: 20 },
  { eventType: 'activity_attended', points: 3, dailyCap: 6 },
  { eventType: 'poll_vote_cast', points: 1, dailyCap: 5 },
  { eventType: 'game_completed', points: 0, dailyCap: 30 },
];

const OUTBOX_EVENT_TYPES = [
  'points.earned',
  'points.award.requested',
  'post.published',
  'comment.created',
  'question.created',
  'activity.joined',
] as const;

const POINTS_EVENT_TYPES = new Set(Object.keys(LABELS));

/** 规则展示顺序：原型「积分怎么来」的 9 组顺序，卡片送/收相邻。 */
const RULE_DISPLAY_ORDER = [
  'forum_post_published',
  'forum_comment_created',
  'qa_answer',
  'qa_answer_accepted',
  'qa_question_created',
  'card_sent',
  'card_received',
  'activity_attended',
  'poll_vote_cast',
  'game_completed',
  'manual_adjustment',
];

const RULE_ORDER_INDEX = new Map(RULE_DISPLAY_ORDER.map((eventType, index) => [eventType, index]));

interface LedgerCursor {
  [key: string]: unknown;
  t: string;
  id: string;
}

@Injectable()
export class PointsService {
  private readonly logger = new Logger('PointsService');
  private processing = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------------------------------------------------------- 本人视图

  async me(actor: JwtPayload) {
    const now = new Date();
    const windowStart = new Date(now.getTime() - RANKING_WINDOW * 86400_000);
    const dayStart = this.startOfShanghaiDay(now);

    const [profile, ledger, today, total, activeCount, rules] = await Promise.all([
      this.directory.userSummary(actor.sub),
      this.prisma.pointsLedger.findMany({
        where: { userId: actor.sub, createdAt: { gte: windowStart }, points: { not: 0 } },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: 5,
      }),
      this.prisma.pointsLedger.aggregate({
        where: { userId: actor.sub, createdAt: { gte: dayStart }, eventType: { not: 'manual_adjustment' } },
        _sum: { points: true },
      }),
      this.prisma.pointsLedger.aggregate({
        where: { userId: actor.sub },
        _sum: { points: true },
      }),
      this.prisma.user.count({ where: { deletedAt: null, status: 'active' } }),
      this.ruleList(),
    ]);

    const windowSum = await this.prisma.pointsLedger.aggregate({
      where: { userId: actor.sub, createdAt: { gte: windowStart } },
      _sum: { points: true },
    });
    const windowPoints = windowSum._sum.points ?? 0;
    const todayPoints = today._sum.points ?? 0;
    const dailyCap = DEFAULT_DAILY_CAP;

    const personal = await this.rankingRows(windowStart);
    const myIndex = personal.findIndex((row) => row.userId === actor.sub);
    let personalRank = myIndex >= 0 ? myIndex + 1 : null;
    if (personalRank === null) {
      const ahead = await this.prisma.pointsLedger.groupBy({
        by: ['userId'],
        where: { createdAt: { gte: windowStart } },
        _sum: { points: true },
        having: { points: { _sum: { gt: windowPoints } } },
      });
      personalRank = ahead.length + 1;
    }

    return {
      userId: actor.sub,
      name: profile?.name ?? '',
      balance: total._sum.points ?? 0,
      windowDays: RANKING_WINDOW,
      windowPoints,
      todayPoints,
      dailyCap,
      todayRemaining: Math.max(dailyCap - todayPoints, 0),
      rank: { personal: personalRank, total: activeCount, windowDays: RANKING_WINDOW },
      recent: ledger.map((row) => this.toEntry(row)),
      rules: this.sortRules(rules.filter((rule) => rule.eventType !== 'manual_adjustment')).map((rule) => ({
        eventType: rule.eventType,
        label: LABELS[rule.eventType] ?? rule.eventType,
        points: rule.points,
        dailyCap: rule.dailyCap ?? null,
        active: rule.enabled,
        updatedAt: rule.updatedAt.toISOString(),
      })),
      asOf: new Date().toISOString(),
    };
  }

  async ledger(user: JwtPayload, query: LedgerQueryDto) {
    return this.queryLedger(user.sub, query);
  }

  async adminLedger(query: AdminLedgerQueryDto) {
    if (!query.userId) throw new DomainError('VALIDATION_FAILED', '缺少 userId', { field: 'userId' }, 422);
    return this.queryLedger(query.userId, query);
  }

  async ranking(user: JwtPayload, window?: number) {
    if (window !== undefined && window !== RANKING_WINDOW) {
      throw new DomainError('POINTS_RANKING_WINDOW_INVALID', '排行榜窗口仅支持 90 天', { field: 'window' }, 422);
    }
    const now = new Date();
    const windowStart = new Date(now.getTime() - RANKING_WINDOW * 86400_000);
    const [personal, departments, rules] = await Promise.all([
      this.rankingRows(windowStart),
      this.departmentRows(windowStart),
      this.ruleList(),
    ]);

    const top = personal.slice(0, TOP_PERSONAL).map((row, index) => ({
      rank: index + 1,
      userId: row.userId,
      name: row.name,
      dept: row.dept,
      avatarUrl: null as string | null,
      points: row.points,
      isMe: row.userId === user.sub,
    }));

    const myIndex = personal.findIndex((row) => row.userId === user.sub);
    const myRank =
      myIndex >= 0 && myIndex < TOP_PERSONAL
        ? null
        : {
            rank: myIndex >= 0 ? myIndex + 1 : null,
            points: myIndex >= 0 ? personal[myIndex].points : 0,
            total: personal.length,
          };

    return {
      windowDays: RANKING_WINDOW,
      asOf: new Date().toISOString(),
      privacyThreshold: PRIVACY_THRESHOLD,
      personal: top,
      departments,
      myRank,
      pointsRules: this.displayRules(rules),
    };
  }

  async adminRanking(query: AdminRankingQueryDto) {
    const now = new Date();
    const windowStart = new Date(now.getTime() - RANKING_WINDOW * 86400_000);
    const rows = await this.rankingRows(windowStart);
    return {
      windowDays: RANKING_WINDOW,
      includeSuppressed: query.includeSuppressed ?? false,
      personal: rows.slice(0, 100).map((row, index) => ({
        rank: index + 1,
        userId: row.userId,
        name: row.name,
        dept: row.dept,
        points: row.points,
      })),
      departments: await this.departmentRows(windowStart),
    };
  }

  // ---------------------------------------------------------------- 规则

  async rules() {
    const list = await this.ruleList();
    const version = list.reduce((max, rule) => Math.max(max, rule.version), 0) || 1;
    const updatedAt = list.reduce<Date | null>(
      (latest, rule) => (!latest || rule.updatedAt > latest ? rule.updatedAt : latest),
      null,
    );
    return {
      version,
      updatedAt: (updatedAt ?? new Date()).toISOString(),
      items: list.map((rule) => ({
        eventType: rule.eventType,
        label: LABELS[rule.eventType] ?? rule.eventType,
        points: rule.points,
        dailyCap: rule.dailyCap,
        active: rule.enabled,
        updatedBy: null,
        updatedAt: rule.updatedAt.toISOString(),
      })),
    };
  }

  async updateRules(actor: JwtPayload, dto: UpdatePointsRulesDto, ifMatch: string | undefined, meta: { ip?: string; ua?: string; requestId?: string }) {
    const current = await this.ruleList();
    const version = current.reduce((max, rule) => Math.max(max, rule.version), 0) || 1;
    if (ifMatch && this.parseVersion(ifMatch) !== null && this.parseVersion(ifMatch) !== version) {
      throw new DomainError('POINTS_RULE_VERSION_CONFLICT', '积分规则已被他人修改，请刷新后重试', undefined, 409);
    }

    const before = current.map((rule) => ({ eventType: rule.eventType, points: rule.points, dailyCap: rule.dailyCap, active: rule.enabled }));
    const nextVersion = version + 1;

    for (const input of dto.rules) {
      if (input.eventType === 'game_completed' && input.points !== 0) {
        throw new DomainError('POINTS_RULE_INVALID', '完成闯关的积分由答题数动态计算，规则值固定为 0', { field: 'points' }, 422);
      }
      await this.prisma.pointsRule.upsert({
        where: { eventType: input.eventType },
        create: {
          eventType: input.eventType,
          points: input.points,
          dailyCap: input.dailyCap ?? null,
          enabled: input.active ?? true,
          version: nextVersion,
        },
        update: {
          points: input.points,
          dailyCap: input.dailyCap ?? null,
          enabled: input.active ?? true,
          version: nextVersion,
        },
      });
    }

    await this.audit.record({
      actorId: actor.sub,
      action: 'points.rule.updated',
      targetType: 'points_rule',
      before,
      after: dto.rules,
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });

    const updated = await this.ruleList();
    return {
      version: nextVersion,
      updatedAt: new Date().toISOString(),
      rules: updated.map((rule) => ({
        eventType: rule.eventType,
        points: rule.points,
        dailyCap: rule.dailyCap,
        active: rule.enabled,
      })),
    };
  }

  // ---------------------------------------------------------------- 手工调整

  async createAdjustment(actor: JwtPayload, dto: CreateAdjustmentDto) {
    if (dto.userId === actor.sub) {
      throw new DomainError('POINTS_ADJUSTMENT_INVALID', '不能调整自己的积分', { field: 'userId' }, 422);
    }
    const target = await this.prisma.user.findFirst({
      where: { id: dto.userId, deletedAt: null, status: 'active' },
      select: { id: true, name: true },
    });
    if (!target) throw new DomainError('POINTS_USER_NOT_FOUND', '用户不存在或已离职', undefined, 404);

    const row = await this.prisma.pointsAdjustment.create({
      data: {
        userId: dto.userId,
        points: dto.points,
        reason: dto.reason,
        status: 'pending',
        requestedBy: actor.sub,
      },
    });

    await this.audit.record({
      actorId: actor.sub,
      action: 'points.adjustment.requested',
      targetType: 'points_adjustment',
      targetId: row.id,
      after: { userId: dto.userId, points: dto.points, reason: dto.reason },
    });

    return {
      id: row.id,
      status: row.status,
      userId: row.userId,
      userName: target.name,
      points: row.points,
      reason: row.reason,
      requestedBy: row.requestedBy,
      requestedAt: row.createdAt.toISOString(),
      requiresApproval: true,
      version: 1,
    };
  }

  async decideAdjustment(actor: JwtPayload, id: string, dto: DecideAdjustmentDto) {
    const row = await this.prisma.pointsAdjustment.findUnique({ where: { id } });
    if (!row) throw new DomainError('POINTS_ADJUSTMENT_NOT_FOUND', '调整申请不存在', undefined, 404);
    if (row.status !== 'pending') {
      throw new DomainError('POINTS_ADJUSTMENT_INVALID', '该申请已处理', undefined, 409);
    }
    if (row.requestedBy === actor.sub) {
      throw new DomainError('POINTS_ADJUSTMENT_INVALID', '需要另一位管理员复核', undefined, 403);
    }

    const status = dto.decision === 'approve' ? 'approved' : 'rejected';
    const updated = await this.prisma.pointsAdjustment.update({
      where: { id },
      data: { status, reviewedBy: actor.sub },
    });

    if (status === 'approved') {
      await this.award(row.userId, 'manual_adjustment', row.points, {
        adjustmentId: row.id,
        reason: row.reason,
        eventId: `adjustment:${row.id}`,
      });
    }

    await this.audit.record({
      actorId: actor.sub,
      action: `points.adjustment.${status}`,
      targetType: 'points_adjustment',
      targetId: id,
      before: { status: row.status },
      after: { status, reason: dto.reason ?? null },
    });

    return {
      id: updated.id,
      status: updated.status,
      userId: updated.userId,
      points: updated.points,
      reviewedBy: updated.reviewedBy,
      reviewedAt: updated.updatedAt.toISOString(),
    };
  }

  // ---------------------------------------------------------------- 发分（供其他模块/Outbox 使用）

  /** 幂等发放积分：eventId 相同不会重复入账；受日上限约束。 */
  async award(
    userId: string,
    eventType: string,
    amount?: number,
    meta?: { eventId?: string; reason?: string; [key: string]: unknown },
  ): Promise<{ awarded: number; eventId: string; capped: boolean }> {
    const eventId = String(meta?.eventId ?? `${eventType}:${userId}:${Date.now()}`);
    const existing = await this.prisma.pointsLedger.findUnique({ where: { eventId } });
    if (existing) return { awarded: existing.points, eventId, capped: false };

    const rule = await this.prisma.pointsRule.findUnique({ where: { eventType } });
    if (!rule || !rule.enabled) return { awarded: 0, eventId, capped: false };

    // 闯关按最佳成绩增量、手工调整按申请值，其余一律以当前规则表为准。
    let points =
      eventType === 'game_completed' || eventType === 'manual_adjustment'
        ? typeof amount === 'number'
          ? amount
          : 0
        : rule.points;
    let capped = false;
    if (rule.dailyCap && rule.dailyCap > 0 && eventType !== 'manual_adjustment') {
      const day = this.shanghaiDayKey(new Date());
      const counter = await this.prisma.pointsDailyCounter.findUnique({
        where: { userId_date_eventType: { userId, date: day, eventType } },
      });
      const used = counter?.points ?? 0;
      const remaining = Math.max(rule.dailyCap - used, 0);
      if (points > remaining) {
        points = remaining;
        capped = true;
      }
    }
    if (points === 0) return { awarded: 0, eventId, capped };

    try {
      await this.prisma.$transaction([
        this.prisma.pointsLedger.create({
          data: {
            userId,
            eventType,
            eventId,
            points,
            ruleVersion: rule?.version ?? 1,
            meta: (meta ?? undefined) as never,
          },
        }),
        this.prisma.userPoints.upsert({
          where: { userId },
          create: { userId, total: points },
          update: { total: { increment: points } },
        }),
        this.prisma.pointsDailyCounter.upsert({
          where: { userId_date_eventType: { userId, date: this.shanghaiDayKey(new Date()), eventType } },
          create: { userId, date: this.shanghaiDayKey(new Date()), eventType, count: 1, points },
          update: { count: { increment: 1 }, points: { increment: points } },
        }),
      ]);
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        return { awarded: 0, eventId, capped: false };
      }
      throw error;
    }

    return { awarded: points, eventId, capped };
  }

  /**
   * 消费 outbox 中的积分事件与原始领域事件（幂等、单飞）。
   * 由 PointsOutboxWorker 每 30s 调用，也可由管理端点手动触发。
   */
  async processOutbox(limit = 50): Promise<{ processed: number; failed: number; dead: number }> {
    if (this.processing) return { processed: 0, failed: 0, dead: 0 };
    this.processing = true;

    let processed = 0;
    let failed = 0;
    let dead = 0;

    try {
      const now = new Date();
      const events = await this.prisma.outbox.findMany({
        where: {
          eventType: { in: [...OUTBOX_EVENT_TYPES] },
          status: { in: ['pending', 'failed'] },
          OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
        },
        orderBy: { createdAt: 'asc' },
        take: Math.min(Math.max(limit, 1), 200),
      });

      for (const event of events) {
        let claimed = false;
        try {
          const claim = await this.prisma.outbox.updateMany({
            where: {
              id: event.id,
              status: { in: ['pending', 'failed'] },
              OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: new Date() } }],
            },
            data: { status: 'sending' },
          });
          if (claim.count === 0) continue;
          claimed = true;

          await this.consumeOutboxEvent(event);
          await this.prisma.outbox.update({
            where: { id: event.id },
            data: { status: 'processed', processedAt: new Date(), lastError: null },
          });
          processed += 1;
        } catch (error) {
          const message = (error as Error).message;
          if (!claimed) {
            this.logger.warn(`points outbox claim failed ${event.id}: ${message}`);
            continue;
          }
          const retryCount = event.retryCount + 1;
          const isDead = retryCount >= 3;
          const backoffMinutes = retryCount === 1 ? 1 : retryCount === 2 ? 5 : 15;
          await this.prisma.outbox
            .update({
              where: { id: event.id },
              data: {
                status: isDead ? 'dead' : 'failed',
                retryCount,
                nextRetryAt: isDead ? null : new Date(Date.now() + backoffMinutes * 60_000),
                lastError: message.slice(0, 500),
              },
            })
            .catch(() => undefined);
          this.logger.warn(`points outbox failed ${event.id}: ${message}`);
          if (isDead) dead += 1;
          else failed += 1;
        }
      }
    } finally {
      this.processing = false;
    }

    return { processed, failed, dead };
  }

  /** 将一条 Outbox 事件映射为积分账本写入；跳过项直接返回并标记已消费。 */
  private async consumeOutboxEvent(event: {
    id: string;
    eventType: string;
    payload: unknown;
  }): Promise<void> {
    const envelope = (event.payload ?? {}) as {
      data?: Record<string, unknown>;
      eventId?: string;
    };
    const data = envelope.data ?? {};

    switch (event.eventType) {
      case 'post.published': {
        const authorId = this.requireString(data.authorId, 'authorId');
        const postId = this.requireString(data.postId, 'postId');
        await this.award(authorId, 'forum_post_published', undefined, {
          eventId: `post:${postId}`,
          source: 'forum',
        });
        return;
      }
      case 'comment.created': {
        const authorId = this.requireString(data.authorId, 'authorId');
        // 评论自己的帖子不计分，但仍标记事件已消费。
        if (typeof data.postAuthorId === 'string' && authorId === data.postAuthorId) return;
        const commentId = this.requireString(data.commentId, 'commentId');
        await this.award(authorId, 'forum_comment_created', undefined, {
          eventId: `forum_comment:${commentId}`,
          source: 'forum',
        });
        return;
      }
      case 'question.created': {
        const authorId = this.requireString(data.authorId, 'authorId');
        const questionId = this.requireString(data.questionId, 'questionId');
        await this.award(authorId, 'qa_question_created', undefined, {
          eventId: `question:${questionId}`,
          source: 'qa',
        });
        return;
      }
      case 'activity.joined': {
        // 候补中不计分；候补事件也标记已消费。
        if (data.status === 'waitlist') return;
        if (data.status !== 'joined') {
          throw new Error(`unexpected activity status: ${String(data.status)}`);
        }
        const userId = this.requireString(data.userId, 'userId');
        const activityId = this.requireString(data.activityId, 'activityId');
        const baseEventId = `activity:${activityId}:${userId}`;
        const promoted = data.promoted === true;
        if (promoted) {
          // 先报名已入账（取消不扣回）后又候补转正：每活动只计一次，不再加分。
          const existing = await this.prisma.pointsLedger.findUnique({
            where: { eventId: baseEventId },
            select: { id: true },
          });
          if (existing) return;
        }
        const eventId = promoted ? `${baseEventId}:promoted` : baseEventId;
        await this.award(userId, 'activity_attended', undefined, {
          eventId,
          source: 'clubs',
        });
        return;
      }
      case 'points.earned':
      case 'points.award.requested': {
        const userId = this.requireString(data.userId, 'userId');
        const eventType = this.requireString(data.eventType, 'eventType');
        if (!POINTS_EVENT_TYPES.has(eventType)) {
          throw new Error(`unknown points eventType: ${eventType}`);
        }
        const amount =
          typeof data.points === 'number'
            ? data.points
            : typeof data.amount === 'number'
              ? data.amount
              : undefined;
        if (
          amount === undefined &&
          (eventType === 'game_completed' || eventType === 'manual_adjustment')
        ) {
          throw new Error(`missing points for ${eventType}`);
        }
        const eventId = this.requireString(
          data.eventId ?? envelope.eventId ?? `outbox:${event.id}`,
          'eventId',
        );
        await this.award(userId, eventType, amount, {
          eventId,
          source: SOURCES[eventType] ?? 'system',
        });
        return;
      }
      default:
        throw new Error(`unsupported points outbox event: ${event.eventType}`);
    }
  }

  // ---------------------------------------------------------------- 内部

  private async queryLedger(userId: string, query: LedgerQueryDto) {
    const limit = parseLimit(query.limit, 20, 100);
    const cursor = query.cursor ? decodeCursor<LedgerCursor>(query.cursor) : null;
    if (query.cursor && (!cursor || !cursor.t || !cursor.id)) {
      throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
    }

    const from = query.from ? this.parseDay(query.from) : new Date(Date.now() - RANKING_WINDOW * 86400_000);
    const to = query.to ? this.endOfDay(this.parseDay(query.to)) : new Date();
    if (from > to) {
      throw new DomainError('POINTS_LEDGER_INVALID_FILTER', '起始日期不能晚于结束日期', { field: 'from' }, 422);
    }

    const where: Record<string, unknown> = {
      userId,
      points: { not: 0 },
      createdAt: { gte: from, lte: to },
    };
    if (query.eventType) where.eventType = query.eventType;
    if (query.direction === 'earn') where.points = { gt: 0 };
    if (query.direction === 'adjust') where.eventType = 'manual_adjustment';

    if (cursor) {
      const at = new Date(cursor.t);
      where.OR = [{ createdAt: { lt: at } }, { createdAt: at, id: { lt: cursor.id } }];
      where.createdAt = { gte: from, lte: to };
    }

    const [rows, total] = await Promise.all([
      this.prisma.pointsLedger.findMany({
        where: where as never,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      this.prisma.pointsLedger.count({ where: where as never }),
    ]);

    const hasMore = rows.length > limit;
    const items = rows.slice(0, limit);
    const last = items[items.length - 1];
    return {
      items: items.map((row) => this.toEntry(row)),
      nextCursor:
        hasMore && last
          ? encodeCursor({ t: last.createdAt.toISOString(), id: last.id } satisfies LedgerCursor)
          : null,
      total,
    };
  }

  private toEntry(row: { id: string; eventType: string; points: number; createdAt: Date }) {
    return {
      id: row.id,
      eventType: row.eventType,
      label: LABELS[row.eventType] ?? row.eventType,
      points: row.points,
      source: SOURCES[row.eventType] ?? 'system',
      createdAt: row.createdAt.toISOString(),
    };
  }

  private async ruleList() {
    const rows = await this.prisma.pointsRule.findMany({ orderBy: { eventType: 'asc' } });
    if (rows.length > 0) return rows;
    return DEFAULT_RULES.map((rule) => ({
      id: rule.eventType,
      eventType: rule.eventType,
      points: rule.points,
      dailyCap: rule.dailyCap,
      enabled: true,
      version: 1,
      updatedAt: new Date(),
    }));
  }

  /** 稳定展示顺序（原型「积分怎么来」顺序），未知类型排在最后。 */
  private sortRules<T extends { eventType: string }>(rules: T[]): T[] {
    return [...rules].sort(
      (a, b) =>
        (RULE_ORDER_INDEX.get(a.eventType) ?? RULE_DISPLAY_ORDER.length) -
          (RULE_ORDER_INDEX.get(b.eventType) ?? RULE_DISPLAY_ORDER.length) ||
        a.eventType.localeCompare(b.eventType),
    );
  }

  /**
   * 排行规则卡：9 组展示行，送/收点赞卡合并为 1 组；仅启用规则，不含手工调整。
   * 顺序固定为发帖、评论、回答、采纳、提问、卡片、活动、投票、闯关。
   */
  private displayRules(
    rules: Array<{ eventType: string; points: number; enabled: boolean }>,
  ): Array<{ action: string; points: string }> {
    const enabled = new Map(
      rules.filter((rule) => rule.enabled).map((rule) => [rule.eventType, rule]),
    );
    const rows: Array<{ action: string; points: string }> = [];

    const simple: Array<[string, string]> = [
      ['forum_post_published', '发帖'],
      ['forum_comment_created', '评论'],
      ['qa_answer', '回答'],
      ['qa_answer_accepted', '回答被采纳'],
      ['qa_question_created', '提问'],
    ];
    for (const [eventType, action] of simple) {
      const rule = enabled.get(eventType);
      if (rule) rows.push({ action, points: `+${rule.points}` });
    }

    const sent = enabled.get('card_sent');
    const received = enabled.get('card_received');
    if (sent || received) {
      const points =
        sent && received
          ? sent.points === received.points
            ? `+${sent.points}`
            : `+${sent.points} / +${received.points}`
          : `+${(sent ?? received)!.points}`;
      rows.push({ action: '送出 / 收到点赞卡', points });
    }

    const activity = enabled.get('activity_attended');
    if (activity) rows.push({ action: '报名并参加活动', points: `+${activity.points}` });

    const poll = enabled.get('poll_vote_cast');
    if (poll) rows.push({ action: '投票', points: `+${poll.points}` });

    if (enabled.has('game_completed')) {
      rows.push({ action: '完成新人闯关', points: '答对题数 ×5' });
    }

    return rows;
  }

  private requireString(value: unknown, field: string): string {
    if (typeof value !== 'string' || value.length === 0) {
      throw new Error(`missing or invalid ${field}`);
    }
    return value;
  }

  private async rankingRows(windowStart: Date) {
    const grouped = await this.prisma.pointsLedger.groupBy({
      by: ['userId'],
      where: { createdAt: { gte: windowStart } },
      _sum: { points: true },
      _max: { createdAt: true },
      orderBy: { _sum: { points: 'desc' } },
    });
    const ids = grouped.map((row) => row.userId);
    const [users, departments] = await Promise.all([
      this.prisma.user.findMany({
        where: { id: { in: ids }, deletedAt: null, status: 'active' },
        select: { id: true, name: true, deptId: true },
      }),
      this.prisma.department.findMany({ select: { id: true, name: true } }),
    ]);
    const userMap = new Map(users.map((u) => [u.id, u]));
    const deptMap = new Map(departments.map((d) => [d.id, d.name]));

    return grouped
      .filter((row) => userMap.has(row.userId))
      .map((row) => {
        const user = userMap.get(row.userId)!;
        return {
          userId: row.userId,
          name: user.name,
          dept: user.deptId ? deptMap.get(user.deptId) ?? null : null,
          deptId: user.deptId,
          points: row._sum.points ?? 0,
          lastEarnedAt: row._max.createdAt ?? new Date(0),
        };
      })
      .sort(
        (a, b) =>
          b.points - a.points ||
          a.lastEarnedAt.getTime() - b.lastEarnedAt.getTime() ||
          a.userId.localeCompare(b.userId),
      );
  }

  private async departmentRows(windowStart: Date) {
    const [grouped, departments, users] = await Promise.all([
      this.prisma.pointsLedger.groupBy({
        by: ['userId'],
        where: { createdAt: { gte: windowStart } },
        _sum: { points: true },
      }),
      this.prisma.department.findMany({ select: { id: true, name: true } }),
      this.prisma.user.findMany({
        where: { deletedAt: null, status: 'active' },
        select: { id: true, deptId: true },
      }),
    ]);
    const deptByUser = new Map(users.map((u) => [u.id, u.deptId]));
    const totals = new Map<string, { points: number; headcount: number }>();
    for (const user of users) {
      if (!user.deptId) continue;
      const entry = totals.get(user.deptId) ?? { points: 0, headcount: 0 };
      entry.headcount += 1;
      totals.set(user.deptId, entry);
    }
    for (const row of grouped) {
      const deptId = deptByUser.get(row.userId);
      if (!deptId) continue;
      const entry = totals.get(deptId);
      if (entry) entry.points += row._sum.points ?? 0;
    }

    return [...totals.entries()]
      .filter(([, entry]) => entry.headcount >= PRIVACY_THRESHOLD)
      .map(([deptId, entry]) => ({
        deptId,
        dept: departments.find((d) => d.id === deptId)?.name ?? '',
        headcount: entry.headcount,
        totalPoints: entry.points,
        avgPoints: Math.round((entry.points / entry.headcount) * 10) / 10,
      }))
      .sort((a, b) => b.avgPoints - a.avgPoints)
      .slice(0, TOP_DEPARTMENTS)
      .map((row, index) => ({ rank: index + 1, ...row }));
  }

  private parseVersion(ifMatch: string): number | null {
    const match = /points-rules-(\d+)/.exec(ifMatch);
    return match ? Number(match[1]) : null;
  }

  private parseDay(value: string): Date {
    const date = new Date(`${value}T00:00:00+08:00`);
    if (Number.isNaN(date.getTime())) {
      throw new DomainError('POINTS_LEDGER_INVALID_FILTER', '日期格式应为 YYYY-MM-DD', { field: value }, 422);
    }
    return date;
  }

  private endOfDay(date: Date): Date {
    return new Date(date.getTime() + 86400_000 - 1);
  }

  private startOfShanghaiDay(date: Date): Date {
    return new Date(`${this.shanghaiDayKey(date)}T00:00:00+08:00`);
  }

  private shanghaiDayKey(date: Date): string {
    const shifted = new Date(date.getTime() + 8 * 3600_000);
    return shifted.toISOString().slice(0, 10);
  }

  private hash(text: string): string {
    return createHash('sha256').update(text).digest('hex');
  }
}
