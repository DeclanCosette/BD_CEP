import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import {
  assertHrRedirect,
  assertNoSensitive,
  assertPlainText,
} from './content';
import type {
  CeoListQueryDto,
  CreateCeoMessageDto,
  CreateReplyDto,
  LikeDto,
  PatchCeoMessageDto,
  PinCeoMessageDto,
  UpdateReplyDto,
} from './dto';

interface CeoCursor {
  g: string;
  t: string;
  id: string;
  o?: number;
  [key: string]: unknown;
}

const ONLINE_SCHEDULE = '每月 15 日 19:00—21:00';
const SIGNATURE = '把问题摆到桌面上，比在走廊里说三遍有用。';

@Injectable()
export class CeoService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  async list(user: JwtPayload, query: CeoListQueryDto) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CeoCursor>(query.cursor);
    const status = query.status ?? 'all';
    const sort = query.sort ?? 'recommended';
    const moderator = this.isModerator(user);

    if (status === 'hidden' && !moderator) {
      throw new DomainError('FORBIDDEN_ROLE', '仅 CEO 或管理员可查看已隐藏留言', undefined, 403);
    }

    const baseWhere = {
      deletedAt: null,
      ...(status === 'all' ? { status: { in: ['pending', 'replied'] } } : { status }),
    };

    const cursorWhere = cursor ? this.cursorWhere(cursor) : undefined;
    const where = cursorWhere ? { AND: [baseWhere, cursorWhere] } : baseWhere;

    const [rows, summary] = await Promise.all([
      sort === 'recommended'
        ? this.recommendedRows(baseWhere, limit, cursor)
        : this.prisma.ceoMessage.findMany({
            where,
            orderBy:
              sort === 'latest'
                ? [{ createdAt: 'desc' as const }, { id: 'desc' as const }]
                : [{ likeCount: 'desc' as const }, { createdAt: 'desc' as const }, { id: 'desc' as const }],
            take: limit + 1,
          }),
      this.summary(),
    ]);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const [authors, replies, reactions, total] = await Promise.all([
      this.directory.usersByIds(pageRows.map((row) => row.authorId)),
      pageRows.length
        ? this.prisma.ceoReply.findMany({ where: { messageId: { in: pageRows.map((row) => row.id) } } })
        : Promise.resolve([]),
      pageRows.length
        ? this.prisma.reaction.findMany({
            where: {
              targetType: 'ceo_message',
              targetId: { in: pageRows.map((row) => row.id) },
              userId: user.sub,
              kind: 'like',
            },
          })
        : Promise.resolve([]),
      this.prisma.ceoMessage.count({ where: baseWhere }),
    ]);
    const replyAuthorIds = replies.map((reply) => reply.authorId);
    const replyAuthors = await this.directory.usersByIds(replyAuthorIds);
    const replyMap = new Map(replies.map((reply) => [reply.messageId, reply]));
    const liked = new Set(reactions.map((row) => row.targetId));

    const items = pageRows.map((row) => {
      const info = authors.get(row.authorId);
      const reply = replyMap.get(row.id);
      return {
        id: row.id,
        author: {
          id: row.authorId,
          name: info?.name ?? '匿名同事',
          dept: row.dept ?? info?.deptName ?? '',
          avatarUrl: null,
        },
        dept: row.dept ?? info?.deptName ?? '',
        body: row.body,
        likeCount: row.likeCount,
        likedByMe: liked.has(row.id),
        status: row.status,
        pinned: row.pinned,
        createdAt: row.createdAt.toISOString(),
        waitingDays:
          row.status === 'pending'
            ? Math.floor((Date.now() - row.createdAt.getTime()) / 86_400_000)
            : null,
        reply: reply
          ? {
              id: reply.id,
              body: reply.body,
              author: {
                id: reply.authorId,
                name: replyAuthors.get(reply.authorId)?.name ?? '雷总',
              },
              createdAt: reply.createdAt.toISOString(),
              updatedAt: reply.updatedAt.toISOString(),
              edited: reply.updatedAt.getTime() - reply.createdAt.getTime() > 1000,
            }
          : null,
      };
    });

    const last = pageRows[pageRows.length - 1];
    let nextCursor: string | null = null;
    if (hasMore && last) {
      if (sort === 'recommended') {
        const offset = cursor?.g === 'recommended' ? Number(cursor.o ?? 0) : 0;
        nextCursor = encodeCursor({ g: 'recommended', o: offset + limit, t: '', id: '' });
      } else {
        nextCursor = encodeCursor(this.cursorFor(last, sort));
      }
    }
    return {
      ...pageResult(items, nextCursor, total),
      summary,
    };
  }

  async create(user: JwtPayload, dto: CreateCeoMessageDto, meta: RequestMeta) {
    const body = assertPlainText(dto.body, 500, '留言');
    assertNoSensitive(body);
    assertHrRedirect(body);

    const duplicate = await this.prisma.ceoMessage.findFirst({
      where: {
        authorId: user.sub,
        body,
        createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
      },
    });
    if (duplicate) {
      throw new DomainError('CONFLICT_DUPLICATE', '请勿重复提交相同留言', undefined, 409);
    }

    const dept = await this.secondLevelDept(user.sub);
    const message = await this.prisma.ceoMessage.create({
      data: { authorId: user.sub, dept, body, status: 'pending' },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'ceo.message.created',
      targetType: 'ceo_message',
      targetId: message.id,
      after: { authorId: user.sub, dept },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('ceo.message.created', { messageId: message.id, dept }, user.sub);

    const guidance = /身份证|手机号|客户信息/.test(body)
      ? '请勿在公开留言中填写身份证、手机号或客户信息。'
      : null;

    return {
      id: message.id,
      status: message.status,
      dept,
      guidance,
      createdAt: message.createdAt.toISOString(),
    };
  }

  async like(user: JwtPayload, messageId: string, dto: LikeDto) {
    const message = await this.prisma.ceoMessage.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!message) {
      throw new DomainError('CEO_MESSAGE_NOT_FOUND', '留言不存在或已隐藏', undefined, 404);
    }
    if (message.status === 'hidden') {
      throw new DomainError('CEO_MESSAGE_NOT_FOUND', '留言不存在或已隐藏', undefined, 404);
    }

    const key = {
      targetType_targetId_userId_kind: {
        targetType: 'ceo_message',
        targetId: messageId,
        userId: user.sub,
        kind: 'like',
      },
    };
    const existing = await this.prisma.reaction.findUnique({ where: key });
    let likeCount = message.likeCount;

    if (dto.liked && !existing) {
      likeCount = await this.prisma.$transaction(async (tx) => {
        await tx.reaction.create({
          data: { targetType: 'ceo_message', targetId: messageId, userId: user.sub, kind: 'like' },
        });
        const row = await tx.ceoMessage.update({
          where: { id: messageId },
          data: { likeCount: { increment: 1 } },
        });
        return row.likeCount;
      });
    } else if (!dto.liked && existing) {
      likeCount = await this.prisma.$transaction(async (tx) => {
        await tx.reaction.delete({ where: { id: existing.id } });
        const current = await tx.ceoMessage.findUnique({
          where: { id: messageId },
          select: { likeCount: true },
        });
        const row = await tx.ceoMessage.update({
          where: { id: messageId },
          data: { likeCount: Math.max((current?.likeCount ?? 1) - 1, 0) },
        });
        return row.likeCount;
      });
    }

    return { messageId, liked: dto.liked, likeCount };
  }

  async reply(user: JwtPayload, messageId: string, dto: CreateReplyDto, meta: RequestMeta) {
    this.assertCeo(user);
    const message = await this.prisma.ceoMessage.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!message) {
      throw new DomainError('CEO_MESSAGE_NOT_FOUND', '留言不存在或已隐藏', undefined, 404);
    }
    if (message.status === 'hidden') {
      throw new DomainError('CONFLICT_DUPLICATE', '该留言已隐藏，无法回复', undefined, 409);
    }
    if (message.status === 'replied') {
      throw new DomainError('CONFLICT_DUPLICATE', '该留言已有回复，请使用修改回复', undefined, 409);
    }
    const body = assertPlainText(dto.body, 600, '回复');
    assertNoSensitive(body);

    let created;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const reply = await tx.ceoReply.create({
          data: { messageId, authorId: user.sub, body },
        });
        await tx.ceoMessage.update({
          where: { id: messageId },
          data: { status: 'replied', repliedAt: new Date() },
        });
        return reply;
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new DomainError('CONFLICT_DUPLICATE', '该留言已有回复，请使用修改回复', undefined, 409);
      }
      throw error;
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'ceo.reply.created',
      targetType: 'ceo_reply',
      targetId: created.id,
      after: { messageId, replyId: created.id, authorId: user.sub },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('ceo.reply.created', { messageId, replyId: created.id }, user.sub);
    await this.notify(message.authorId, messageId);

    return {
      replyId: created.id,
      messageId,
      status: 'replied',
      createdAt: created.createdAt.toISOString(),
      edited: false,
    };
  }

  async updateReply(user: JwtPayload, messageId: string, dto: UpdateReplyDto, meta: RequestMeta) {
    this.assertCeo(user);
    const message = await this.prisma.ceoMessage.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!message) {
      throw new DomainError('CEO_MESSAGE_NOT_FOUND', '留言不存在或已隐藏', undefined, 404);
    }
    if (message.status === 'hidden') {
      throw new DomainError('CONFLICT_DUPLICATE', '该留言已隐藏，无法修改回复', undefined, 409);
    }
    const reply = await this.prisma.ceoReply.findUnique({ where: { messageId } });
    if (!reply) {
      throw new DomainError('NOT_FOUND', '回复不存在', undefined, 404);
    }
    const body = assertPlainText(dto.body, 600, '回复');
    assertNoSensitive(body);

    const updated = await this.prisma.ceoReply.update({
      where: { id: reply.id },
      data: { body },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'ceo.reply.updated',
      targetType: 'ceo_reply',
      targetId: reply.id,
      before: { messageId, bodyHash: this.hash(reply.body) },
      after: { messageId, bodyHash: this.hash(updated.body), editReason: dto.editReason },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('ceo.reply.updated', { messageId, replyId: reply.id }, user.sub);

    return {
      replyId: updated.id,
      messageId,
      body: updated.body,
      updatedAt: updated.updatedAt.toISOString(),
      edited: updated.updatedAt.getTime() - updated.createdAt.getTime() > 1000,
    };
  }

  async patchMessage(user: JwtPayload, messageId: string, dto: PatchCeoMessageDto, meta: RequestMeta) {
    this.assertModerator(user);
    const message = await this.prisma.ceoMessage.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!message) {
      throw new DomainError('CEO_MESSAGE_NOT_FOUND', '留言不存在或已隐藏', undefined, 404);
    }
    const reason = dto.reason?.trim();
    if (dto.hidden && (!reason || reason.length < 2)) {
      throw new DomainError('VALIDATION_FAILED', '隐藏留言需填写至少 2 字理由', undefined, 422);
    }

    if (dto.hidden) {
      if (message.status === 'hidden') {
        return this.patchResult(messageId, 'hidden', message.status, message.updatedAt);
      }
      const updated = await this.prisma.ceoMessage.update({
        where: { id: messageId },
        data: { status: 'hidden' },
      });
      await this.audit.record({
        actorId: user.sub,
        action: 'ceo.message.hidden',
        targetType: 'ceo_message',
        targetId: messageId,
        before: { status: message.status },
        after: { status: 'hidden', reason },
        ip: meta.ip,
        ua: meta.ua,
        requestId: meta.requestId,
      });
      await this.outbox.publish('ceo.message.hidden', { messageId, reason }, user.sub);
      return this.patchResult(messageId, 'hidden', message.status, updated.updatedAt);
    }

    if (message.status !== 'hidden') {
      return this.patchResult(messageId, message.status, message.status, message.updatedAt);
    }
    const reply = await this.prisma.ceoReply.findUnique({ where: { messageId } });
    const restored = reply ? 'replied' : 'pending';
    const updated = await this.prisma.ceoMessage.update({
      where: { id: messageId },
      data: { status: restored, repliedAt: reply ? message.repliedAt ?? new Date() : null },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'ceo.message.restored',
      targetType: 'ceo_message',
      targetId: messageId,
      before: { status: 'hidden' },
      after: { status: restored },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('ceo.message.restored', { messageId }, user.sub);
    return this.patchResult(messageId, restored, 'hidden', updated.updatedAt);
  }

  async pinMessage(user: JwtPayload, messageId: string, dto: PinCeoMessageDto, meta: RequestMeta) {
    this.assertModerator(user);
    const message = await this.prisma.ceoMessage.findFirst({
      where: { id: messageId, deletedAt: null },
    });
    if (!message) {
      throw new DomainError('CEO_MESSAGE_NOT_FOUND', '留言不存在或已隐藏', undefined, 404);
    }
    if (message.status === 'hidden') {
      throw new DomainError('CONFLICT_DUPLICATE', '隐藏留言不可置顶', undefined, 409);
    }
    const updated = await this.prisma.ceoMessage.update({
      where: { id: messageId },
      data: { pinned: dto.pinned },
    });
    await this.audit.record({
      actorId: user.sub,
      action: dto.pinned ? 'ceo.message.pinned' : 'ceo.message.unpinned',
      targetType: 'ceo_message',
      targetId: messageId,
      before: { pinned: message.pinned },
      after: { pinned: updated.pinned },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    return { messageId, pinned: updated.pinned, updatedAt: updated.updatedAt.toISOString() };
  }

  // ---------------- 内部 ----------------

  private assertCeo(user: JwtPayload): void {
    if (user.role !== 'ceo') {
      throw new DomainError('FORBIDDEN_ROLE', '仅雷总本人可回复留言', undefined, 403);
    }
  }

  /** 隐藏/恢复/置顶：仅 ceo 与 admin（§8.3；reviewer 不参与 CEO 留言治理）。 */
  private isModerator(user: JwtPayload): boolean {
    return user.role === 'ceo' || user.role === 'admin';
  }

  private assertModerator(user: JwtPayload): void {
    if (!this.isModerator(user)) {
      throw new DomainError('FORBIDDEN_ROLE', '仅雷总或管理员可管理留言', undefined, 403);
    }
  }

  private async summary() {
    const [total, replied, pending, latest] = await Promise.all([
      this.prisma.ceoMessage.count({ where: { deletedAt: null, status: { in: ['pending', 'replied'] } } }),
      this.prisma.ceoMessage.count({ where: { deletedAt: null, status: 'replied' } }),
      this.prisma.ceoMessage.count({ where: { deletedAt: null, status: 'pending' } }),
      this.prisma.ceoMessage.findFirst({
        where: { deletedAt: null, status: 'pending' },
        orderBy: { createdAt: 'asc' },
      }),
    ]);
    const replyRate = total > 0 ? Math.round((replied / total) * 100) : 0;
    return {
      total,
      replied,
      pending,
      replyRate,
      onlineSchedule: ONLINE_SCHEDULE,
      nextOnlineAt: this.nextOnlineAt().toISOString(),
      signature: SIGNATURE,
      latestPendingAt: latest?.createdAt.toISOString() ?? null,
    };
  }

  private nextOnlineAt(): Date {
    const now = new Date();
    let year = now.getFullYear();
    let month = now.getMonth();
    if (now.getDate() >= 15) {
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
    return new Date(year, month, 15, 19, 0, 0);
  }

  private cursorFor(
    row: { id: string; status: string; pinned: boolean; likeCount: number; repliedAt: Date | null; createdAt: Date },
    sort: string,
  ): CeoCursor {
    if (sort === 'latest') return { g: 'latest', t: row.createdAt.toISOString(), id: row.id };
    if (sort === 'likes') {
      return { g: `likes:${row.likeCount}`, t: row.createdAt.toISOString(), id: row.id };
    }
    return row.status === 'replied'
      ? { g: 'replied', t: row.createdAt.toISOString(), id: row.id }
      : { g: `pending:${row.likeCount}`, t: row.createdAt.toISOString(), id: row.id };
  }

  /** recommended：置顶优先；未回复按点赞/时间倒序；已回复按回复时间倒序。 */
  private async recommendedRows(
    baseWhere: Record<string, unknown>,
    limit: number,
    cursor: CeoCursor | null,
  ) {
    const offset = cursor?.g === 'recommended' ? Number(cursor.o ?? 0) : 0;
    const hiddenOnly = (baseWhere as { status?: unknown }).status === 'hidden';
    if (hiddenOnly) {
      return this.prisma.ceoMessage.findMany({
        where: baseWhere,
        orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }],
        skip: offset,
        take: limit + 1,
      });
    }

    const [pinned, pending, replied] = await Promise.all([
      this.prisma.ceoMessage.findMany({
        where: { ...baseWhere, pinned: true },
        orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }],
      }),
      this.prisma.ceoMessage.findMany({
        where: { ...baseWhere, pinned: false, status: 'pending' },
        orderBy: [
          { likeCount: 'desc' as const },
          { createdAt: 'desc' as const },
          { id: 'desc' as const },
        ],
      }),
      this.prisma.ceoMessage.findMany({
        where: { ...baseWhere, pinned: false, status: 'replied' },
        orderBy: [{ repliedAt: 'desc' as const }, { id: 'desc' as const }],
      }),
    ]);
    return [...pinned, ...pending, ...replied].slice(offset, offset + limit + 1);
  }

  private cursorWhere(cursor: CeoCursor): Record<string, unknown> | undefined {
    if (cursor.g === 'recommended') return undefined;
    if (cursor.g === 'latest') {
      return {
        OR: [
          { createdAt: { lt: new Date(cursor.t) } },
          { createdAt: new Date(cursor.t), id: { lt: cursor.id } },
        ],
      };
    }
    // likes
    const likes = Number(cursor.g.slice('likes:'.length)) || 0;
    return {
      OR: [
        { likeCount: { lt: likes } },
        { likeCount: likes, createdAt: { lt: new Date(cursor.t) } },
        { likeCount: likes, createdAt: new Date(cursor.t), id: { lt: cursor.id } },
      ],
    };
  }

  private async secondLevelDept(userId: string): Promise<string> {
    const info = await this.directory.userSummary(userId);
    return info?.deptName ?? '未分配部门';
  }

  private hash(text: string): string {
    let value = 0;
    for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) >>> 0;
    return value.toString(16);
  }

  private patchResult(messageId: string, status: string, previousStatus: string, updatedAt: Date) {
    return {
      id: messageId,
      status,
      previousStatus,
      hiddenAt: status === 'hidden' ? updatedAt.toISOString() : null,
      updatedAt: updatedAt.toISOString(),
    };
  }

  private async notify(authorId: string, messageId: string): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: {
          userId: authorId,
          type: 'system.notice',
          title: '雷总回复了你的留言',
          body: '雷总回复了你的留言，点击查看。',
          link: `/ceo#message-${messageId}`,
          dedupeKey: `ceo.reply:${messageId}`,
        },
      });
    } catch {
      /* 通知失败不阻断回复 */
    }
  }
}
