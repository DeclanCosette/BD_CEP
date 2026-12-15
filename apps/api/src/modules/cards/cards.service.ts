import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { Card, Prisma } from '@prisma/client';
import type { Permission, UserSummary } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  AdminCardListQueryDto,
  CardBox,
  CardListQueryDto,
  CardTag,
  CreateCardDto,
  ExpireCardsDto,
  RecipientsQueryDto,
  RedeemCardDto,
  UpdateCardThemeDto,
  VerifyCardDto,
} from './dto';

interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

interface CursorState {
  skip: number;
  [key: string]: unknown;
}

interface CardUser {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

const CROCKFORD = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
const CODE_LENGTH = 8;
const DAILY_ISSUE_LIMIT = 10;
const DEFAULT_TTL_DAYS = 90;
const RANK_WINDOW_DAYS = 90;
const SHANGHAI_OFFSET_MS = 8 * 60 * 60 * 1000;

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

/** Asia/Shanghai 自然日起点（中国无夏令时，固定 +08:00）。 */
function shanghaiDayStart(base = new Date()): Date {
  const shifted = new Date(base.getTime() + SHANGHAI_OFFSET_MS);
  const y = shifted.getUTCFullYear();
  const m = shifted.getUTCMonth();
  const d = shifted.getUTCDate();
  return new Date(Date.UTC(y, m, d) - SHANGHAI_OFFSET_MS);
}

function shanghaiMonthStart(base = new Date()): Date {
  const shifted = new Date(base.getTime() + SHANGHAI_OFFSET_MS);
  return new Date(Date.UTC(shifted.getUTCFullYear(), shifted.getUTCMonth(), 1) - SHANGHAI_OFFSET_MS);
}

function parseDateOnly(raw: string): Date {
  const [y, m, d] = raw.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d) - SHANGHAI_OFFSET_MS);
}

function normalizeCode(raw: string): string {
  return raw.replace(/\s+/g, '').toUpperCase();
}

function maskCode(code: string): string {
  return `PEN-****`;
}

function randomCode(): string {
  const bytes = randomBytes(CODE_LENGTH);
  let out = 'PEN-';
  for (let i = 0; i < CODE_LENGTH; i += 1) out += CROCKFORD[bytes[i] % CROCKFORD.length];
  return out;
}

function hexLuminance(hex: string): number {
  const value = hex.replace('#', '');
  const channels = [0, 2, 4].map((i) => parseInt(value.slice(i, i + 2), 16) / 255);
  const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** `deep` 对白色的对比度需 ≥ 4.5:1。 */
function contrastOnWhite(hex: string): number {
  return 1.05 / (hexLuminance(hex) + 0.05);
}

@Injectable()
export class CardsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // --------------------------------------------------------------- 主题 / 列表

  async listThemes(user: JwtPayload) {
    void user;
    const themes = await this.prisma.cardTheme.findMany({
      where: { active: true },
      orderBy: [{ sort: 'asc' }, { name: 'asc' }],
    });
    const items = themes.map((t) => this.toTheme(t));
    return { items, total: items.length };
  }

  async listCards(query: CardListQueryDto, user: JwtPayload) {
    await this.expireOverdue();

    const box: CardBox = query.box ?? 'received';
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where = this.boxWhere(box, user.sub);
    const [rows, total] = await Promise.all([
      this.prisma.card.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.card.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeCursor({ skip: skip + limit }) : null;

    const [users, themes] = await Promise.all([
      this.usersFor(page.flatMap((c) => [c.fromUserId, c.toUserId])),
      this.themesByIds(page.map((c) => c.themeId)),
    ]);
    const items = page.map((card) => this.toCard(card, users, themes, user));

    const result = pageResult(items, nextCursor, total);
    if (skip > 0) return result;

    return {
      ...result,
      stats: await this.stats(user.sub),
      topRecipients: await this.topRecipients(user.sub),
    };
  }

  async getCard(id: string, user: JwtPayload) {
    await this.expireOverdue();
    const card = await this.prisma.card.findUnique({ where: { id } });
    if (!card) throw this.notFound();

    const isFrom = card.fromUserId === user.sub;
    const isTo = card.toUserId === user.sub;
    const canManage = this.can(user, 'cards.manage');
    if (!isFrom && !isTo && !canManage) throw this.notFound();

    const [users, themes, redemption] = await Promise.all([
      this.usersFor([card.fromUserId, card.toUserId]),
      this.themesByIds([card.themeId]),
      this.prisma.cardRedemption.findUnique({ where: { cardId: card.id } }),
    ]);

    const base = this.toCard(card, users, themes, user);
    return {
      ...base,
      // 管理端（非参与者）返回掩码兑换码。
      code: isFrom || isTo ? card.code : maskCode(card.code),
      redemption: redemption
        ? {
            id: redemption.id,
            cardId: redemption.cardId,
            operator: this.toUser(users, redemption.operatorId),
            place: redemption.place,
            createdAt: redemption.createdAt.toISOString(),
          }
        : null,
      viewerRole: canManage ? 'admin' : isTo ? 'recipient' : 'sender',
    };
  }

  // ------------------------------------------------------------------ 发卡

  async createCard(dto: CreateCardDto, user: JwtPayload, meta: RequestMeta) {
    if (dto.toUserId === user.sub) {
      throw new DomainError('CARD_SELF_NOT_ALLOWED', '不能发卡给自己', undefined, 422);
    }

    const [theme, recipient] = await Promise.all([
      this.prisma.cardTheme.findUnique({ where: { id: dto.themeId } }),
      this.directory.userSummary(dto.toUserId),
    ]);
    if (!theme) {
      throw new DomainError('VALIDATION_FAILED', '主题不存在', undefined, 422);
    }
    if (!theme.active) {
      throw new DomainError('CARD_THEME_INACTIVE', '主题已停用', undefined, 409);
    }
    if (!recipient) {
      throw new DomainError('CARD_RECIPIENT_INVALID', '收卡人不存在或已离职', undefined, 422);
    }

    const sentToday = await this.prisma.card.count({
      where: { fromUserId: user.sub, createdAt: { gte: shanghaiDayStart() } },
    });
    if (sentToday >= DAILY_ISSUE_LIMIT) {
      throw new DomainError(
        'CARD_DAILY_LIMIT_REACHED',
        `今天已经写了 ${DAILY_ISSUE_LIMIT} 张，明天再来`,
        { limit: DAILY_ISSUE_LIMIT, resetAt: shanghaiDayStart(new Date(Date.now() + 24 * 3600 * 1000)).toISOString() },
        429,
      );
    }

    const ttlDays = Number(process.env.CARD_TTL_DAYS ?? DEFAULT_TTL_DAYS) || DEFAULT_TTL_DAYS;
    const expiresAt = new Date(Date.now() + ttlDays * 24 * 3600 * 1000);

    let card: Card | null = null;
    let lastError: unknown = null;
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        card = await this.prisma.card.create({
          data: {
            themeId: theme.id,
            fromUserId: user.sub,
            toUserId: dto.toUserId,
            tag: dto.tag,
            message: dto.message,
            code: randomCode(),
            status: 'issued',
            expiresAt,
          },
        });
        break;
      } catch (error) {
        lastError = error;
        if (!this.isUniqueViolation(error)) throw error;
      }
    }
    if (!card) {
      void lastError;
      throw new DomainError('CARD_CODE_GENERATION_FAILED', '兑换码生成失败，请重试', undefined, 503);
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'card.issued',
      targetType: 'card',
      targetId: card.id,
      after: { cardId: card.id, fromUser: user.sub, toUser: dto.toUserId, themeCode: theme.code },
      ...meta,
    });
    await this.outbox.publish(
      'card.issued',
      {
        cardId: card.id,
        fromUserId: user.sub,
        toUserId: dto.toUserId,
        themeCode: theme.code,
        eventId: `card:${card.id}:issued`,
      },
      user.sub,
    );
    await this.outbox.publish(
      'points.earned',
      { userId: user.sub, eventType: 'card_sent', points: 2, eventId: `${card.id}:sender`, cardId: card.id },
      user.sub,
    );
    await this.outbox.publish(
      'points.earned',
      { userId: dto.toUserId, eventType: 'card_received', points: 2, eventId: `${card.id}:recipient`, cardId: card.id },
      user.sub,
    );
    await this.outbox.publish(
      'notification.requested',
      { userId: dto.toUserId, template: 'card.received', cardId: card.id },
      user.sub,
    );

    const [users, themes] = await Promise.all([
      this.usersFor([card.fromUserId, card.toUserId]),
      this.themesByIds([card.themeId]),
    ]);
    return this.toCard(card, users, themes, user);
  }

  // -------------------------------------------------------------- 收卡人检索

  async searchRecipients(query: RecipientsQueryDto, user: JwtPayload) {
    void user;
    const q = query.q.trim();
    const limit = Math.min(query.limit ?? 20, 20);
    const depts = await this.prisma.department.findMany({
      where: { name: { contains: q, mode: 'insensitive' } },
      select: { id: true },
    });
    const users = await this.prisma.user.findMany({
      where: {
        deletedAt: null,
        status: 'active',
        OR: [
          { name: { contains: q, mode: 'insensitive' } },
          ...(depts.length ? [{ deptId: { in: depts.map((d) => d.id) } }] : []),
        ],
      },
      take: limit,
      orderBy: { name: 'asc' },
    });
    const map = await this.usersFor(users.map((u) => u.id));
    return {
      items: users.map((u) => this.toUser(map, u.id)),
      nextCursor: null,
    };
  }

  // ------------------------------------------------------------------ 核销

  async redeem(id: string, dto: RedeemCardDto, user: JwtPayload, meta: RequestMeta) {
    const channel = dto.channel ?? 'self';
    const canRedeemOthers = this.can(user, 'cards.redeem');

    if (channel === 'counter') {
      if (!canRedeemOthers) {
        throw new DomainError('FORBIDDEN_ROLE', '没有核销权限', undefined, 403);
      }
      if (!dto.code) {
        throw new DomainError('VALIDATION_FAILED', '柜台核销必须提供兑换码', undefined, 422);
      }
      if (!dto.place || dto.place === 'self') {
        throw new DomainError('VALIDATION_FAILED', '柜台核销必须选择核销地点', undefined, 422);
      }
    } else if (dto.place && dto.place !== 'self') {
      throw new DomainError('VALIDATION_FAILED', '自助核销地点固定为 self', undefined, 422);
    }

    const now = new Date();
    await this.expireOverdue();
    const outcome = await this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ id: string }>>`
        SELECT id FROM cards WHERE id = ${id} FOR UPDATE
      `;
      if (locked.length === 0) throw this.notFound();

      const card = await tx.card.findUnique({ where: { id } });
      if (!card) throw this.notFound();

      if (channel === 'self' && card.toUserId !== user.sub) {
        throw this.notFound();
      }
      if (channel === 'counter' && normalizeCode(dto.code ?? '') !== card.code) {
        throw new DomainError('VALIDATION_FAILED', '兑换码不匹配', undefined, 422);
      }

      if (card.status === 'redeemed') {
        throw new DomainError(
          'CARD_ALREADY_REDEEMED',
          '这张卡已经兑换过了',
          { cardId: card.id, redeemedAt: iso(card.redeemedAt) },
          409,
        );
      }
      if (card.status === 'expired' || (card.expiresAt && card.expiresAt.getTime() <= now.getTime())) {
        throw new DomainError('CARD_EXPIRED', '这张卡已过期', { cardId: card.id }, 410);
      }
      if (card.status !== 'issued') {
        throw new DomainError('CARD_INVALID_STATE', '当前卡片状态不允许核销', undefined, 409);
      }

      const place = channel === 'self' ? 'self' : (dto.place as string);
      const redemption = await tx.cardRedemption.create({
        data: { cardId: card.id, operatorId: user.sub, place },
      });
      const updated = await tx.card.update({
        where: { id: card.id },
        data: { status: 'redeemed', redeemedAt: now, redeemedBy: user.sub },
      });
      return { card: updated, redemption };
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'card.redemption.created',
      targetType: 'card',
      targetId: outcome.card.id,
      after: {
        cardId: outcome.card.id,
        operatorId: user.sub,
        place: outcome.redemption.place,
        channel,
        codeMasked: maskCode(outcome.card.code),
      },
      ...meta,
    });
    await this.outbox.publish(
      'card.redeemed',
      {
        cardId: outcome.card.id,
        operatorId: user.sub,
        place: outcome.redemption.place,
        redeemedAt: iso(outcome.card.redeemedAt),
        channel,
        eventId: `card:${outcome.card.id}:redeemed`,
      },
      user.sub,
    );
    await this.outbox.publish(
      'notification.requested',
      { userId: outcome.card.fromUserId, template: 'card.redeemed', cardId: outcome.card.id },
      user.sub,
    );

    const users = await this.usersFor([outcome.card.toUserId, outcome.card.fromUserId, user.sub]);
    const themes = await this.themesByIds([outcome.card.themeId]);
    const showFullCode = canRedeemOthers || channel === 'self';
    const full = this.toCard(outcome.card, users, themes, user);
    return {
      card: {
        ...full,
        code: showFullCode ? outcome.card.code : maskCode(outcome.card.code),
      },
      redemption: {
        id: outcome.redemption.id,
        cardId: outcome.redemption.cardId,
        operator: this.toUser(users, outcome.redemption.operatorId),
        place: outcome.redemption.place,
        channel,
        createdAt: outcome.redemption.createdAt.toISOString(),
      },
    };
  }

  async verify(dto: VerifyCardDto, user: JwtPayload) {
    const code = normalizeCode(dto.code);
    const card = await this.prisma.card.findUnique({ where: { code } });
    if (!card) {
      return { valid: false, reason: 'not_found', card: null };
    }

    const [theme, users, redemption] = await Promise.all([
      this.prisma.cardTheme.findUnique({ where: { id: card.themeId } }),
      this.usersFor([card.toUserId]),
      this.prisma.cardRedemption.findUnique({ where: { cardId: card.id } }),
    ]);
    const to = this.toUser(users, card.toUserId);
    const summary = {
      id: card.id,
      themeName: theme?.name ?? null,
      toName: to.name,
      toDept: to.dept,
      tag: card.tag,
      status: card.status,
      expiresAt: iso(card.expiresAt),
      redeemedAt: iso(card.redeemedAt),
      redeemedPlace: redemption?.place ?? null,
    };

    let valid = true;
    let reason: 'ok' | 'not_found' | 'already_redeemed' | 'expired' | 'self_not_allowed' = 'ok';
    if (card.status === 'redeemed') {
      valid = false;
      reason = 'already_redeemed';
    } else if (card.status === 'expired' || (card.expiresAt && card.expiresAt.getTime() <= Date.now())) {
      valid = false;
      reason = 'expired';
    } else if (card.toUserId === user.sub) {
      valid = false;
      reason = 'self_not_allowed';
    }

    return { valid, reason, card: summary };
  }

  // ---------------------------------------------------------------- 管理端

  async adminListCards(query: AdminCardListQueryDto, user: JwtPayload) {
    void user;
    const limit = parseLimit(query.limit, 50);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where: Prisma.CardWhereInput = {};
    if (query.status && query.status !== 'all') where.status = query.status;
    if (query.themeId) where.themeId = query.themeId;
    if (query.fromUserId) where.fromUserId = query.fromUserId;
    if (query.toUserId) where.toUserId = query.toUserId;
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: parseDateOnly(query.from) } : {}),
        ...(query.to ? { lt: new Date(parseDateOnly(query.to).getTime() + 24 * 3600 * 1000) } : {}),
      };
    }
    if (query.q) {
      const q = query.q.trim();
      const matched = await this.prisma.user.findMany({
        where: { deletedAt: null, name: { contains: q, mode: 'insensitive' } },
        select: { id: true },
      });
      where.OR = [
        { code: normalizeCode(q) },
        ...(matched.length ? [{ toUserId: { in: matched.map((u) => u.id) } }] : []),
      ];
    }

    const [rows, total, statusGroups] = await Promise.all([
      this.prisma.card.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.card.count({ where }),
      this.prisma.card.groupBy({ by: ['status'], _count: { _all: true } }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const [users, themes] = await Promise.all([
      this.usersFor(page.flatMap((c) => [c.fromUserId, c.toUserId, ...(c.redeemedBy ? [c.redeemedBy] : [])])),
      this.themesByIds(page.map((c) => c.themeId)),
    ]);

    const statusCounts: Record<string, number> = { issued: 0, redeemed: 0, expired: 0 };
    for (const group of statusGroups) statusCounts[group.status] = group._count._all;

    return {
      items: page.map((card) => ({
        id: card.id,
        themeName: themes.get(card.themeId)?.name ?? null,
        from: this.toUser(users, card.fromUserId),
        to: this.toUser(users, card.toUserId),
        tag: card.tag,
        codeMasked: maskCode(card.code),
        status: card.status,
        createdAt: card.createdAt.toISOString(),
        expiresAt: iso(card.expiresAt),
        redeemedAt: iso(card.redeemedAt),
        redeemedBy: card.redeemedBy ? this.toUser(users, card.redeemedBy) : null,
      })),
      nextCursor: hasMore ? encodeCursor({ skip: skip + limit }) : null,
      total,
      statusCounts,
    };
  }

  async expireCards(id: string, dto: ExpireCardsDto, user: JwtPayload, meta: RequestMeta) {
    const ids = [...new Set([id, ...(dto.cardIds ?? [])])].slice(0, 100);
    const cards = await this.prisma.card.findMany({ where: { id: { in: ids } } });
    if (cards.length === 0) throw this.notFound();

    const redeemed = cards.find((c) => c.status === 'redeemed');
    if (redeemed) {
      throw new DomainError('CARD_INVALID_STATE', '已核销的卡片不能失效', { cardId: redeemed.id }, 409);
    }

    const now = new Date();
    const targetIds = cards.filter((c) => c.status === 'issued').map((c) => c.id);
    const skipped = cards.length - targetIds.length;
    if (targetIds.length > 0) {
      await this.prisma.card.updateMany({
        where: { id: { in: targetIds }, status: 'issued' },
        data: { status: 'expired' },
      });
    }

    const items = cards.map((c) => ({
      id: c.id,
      status: targetIds.includes(c.id) ? 'expired' : c.status,
      expiredAt: targetIds.includes(c.id) ? now.toISOString() : null,
    }));

    for (const cardId of targetIds) {
      await this.audit.record({
        actorId: user.sub,
        action: 'card.expired',
        targetType: 'card',
        targetId: cardId,
        after: { cardId, expiredAt: now.toISOString(), reason: dto.reason, actorId: user.sub },
        ...meta,
      });
      await this.outbox.publish(
        'card.expired',
        { cardId, expiredAt: now.toISOString(), reason: dto.reason, actorId: user.sub },
        user.sub,
      );
    }

    return { expired: targetIds.length, skipped, items };
  }

  async adminListThemes(user: JwtPayload) {
    void user;
    const [themes, groups] = await Promise.all([
      this.prisma.cardTheme.findMany({ orderBy: [{ sort: 'asc' }, { name: 'asc' }] }),
      this.prisma.card.groupBy({ by: ['themeId'], _count: { _all: true } }),
    ]);
    const counts = new Map(groups.map((g) => [g.themeId, g._count._all]));
    return {
      items: themes.map((t) => ({
        ...this.toTheme(t),
        frontKey: t.frontKey,
        active: t.active,
        cardCount: counts.get(t.id) ?? 0,
        updatedAt: null,
        version: null,
      })),
      total: themes.length,
    };
  }

  async updateTheme(id: string, dto: UpdateCardThemeDto, user: JwtPayload, meta: RequestMeta) {
    const theme = await this.prisma.cardTheme.findUnique({ where: { id } });
    if (!theme) throw this.notFound();
    if (dto.code !== undefined && dto.code !== theme.code) {
      throw new DomainError('CARD_THEME_CODE_IMMUTABLE', '主题 code 不可修改', undefined, 422);
    }
    if (dto.deep !== undefined && contrastOnWhite(dto.deep) < 4.5) {
      throw new DomainError('CARD_THEME_COLOR_INVALID', '深色对白色对比度需 ≥4.5:1', undefined, 422);
    }
    if (dto.active === false && theme.active) {
      const otherActive = await this.prisma.cardTheme.count({ where: { active: true, id: { not: theme.id } } });
      if (otherActive === 0) {
        throw new DomainError('CARD_THEME_LAST_ACTIVE', '不允许停用最后一个启用主题', undefined, 409);
      }
    }
    if (dto.name !== undefined && dto.name !== theme.name) {
      const duplicate = await this.prisma.cardTheme.findFirst({ where: { name: dto.name, id: { not: theme.id } } });
      if (duplicate) {
        throw new DomainError('VALIDATION_FAILED', '主题名称已存在', undefined, 422);
      }
    }

    const updated = await this.prisma.cardTheme.update({
      where: { id: theme.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.color !== undefined ? { color: dto.color } : {}),
        ...(dto.deep !== undefined ? { deep: dto.deep } : {}),
        ...(dto.frontKey !== undefined ? { frontKey: dto.frontKey } : {}),
        ...(dto.slogan !== undefined ? { slogan: dto.slogan } : {}),
        ...(dto.en !== undefined ? { en: dto.en } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...(dto.sort !== undefined ? { sort: dto.sort } : {}),
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'admin.setting.updated',
      targetType: 'card_theme',
      targetId: updated.id,
      before: { name: theme.name, color: theme.color, deep: theme.deep, active: theme.active, sort: theme.sort },
      after: { name: updated.name, color: updated.color, deep: updated.deep, active: updated.active, sort: updated.sort },
      ...meta,
    });
    await this.outbox.publish(
      'admin.settings.updated',
      {
        key: `card_theme:${updated.id}`,
        before: { name: theme.name, color: theme.color, active: theme.active, sort: theme.sort },
        after: { name: updated.name, color: updated.color, active: updated.active, sort: updated.sort },
      },
      user.sub,
    );

    return {
      ...this.toTheme(updated),
      active: updated.active,
      updatedAt: null,
      version: null,
    };
  }

  // ----------------------------------------------------------------- helpers

  private boxWhere(box: CardBox, userId: string): Prisma.CardWhereInput {
    switch (box) {
      case 'sent':
        return { fromUserId: userId };
      case 'all':
        return { OR: [{ toUserId: userId }, { fromUserId: userId }] };
      case 'pending':
        return { toUserId: userId, status: 'issued' };
      case 'received':
      default:
        return { toUserId: userId };
    }
  }

  /** 懒过期：列表/详情/核销前把超时 issued 卡置为 expired。 */
  private async expireOverdue(): Promise<void> {
    await this.prisma.card.updateMany({
      where: { status: 'issued', expiresAt: { lte: new Date() } },
      data: { status: 'expired' },
    });
  }

  private async stats(userId: string) {
    const [sentThisMonth, receivedTotal, pendingRedeem, redeemedTotal] = await Promise.all([
      this.prisma.card.count({ where: { fromUserId: userId, createdAt: { gte: shanghaiMonthStart() } } }),
      this.prisma.card.count({ where: { toUserId: userId } }),
      this.prisma.card.count({ where: { toUserId: userId, status: 'issued' } }),
      this.prisma.card.count({ where: { toUserId: userId, status: 'redeemed' } }),
    ]);
    return { sentThisMonth, receivedTotal, pendingRedeem, redeemedTotal };
  }

  private async topRecipients(userId: string) {
    void userId;
    const since = new Date(Date.now() - RANK_WINDOW_DAYS * 24 * 3600 * 1000);
    const groups = await this.prisma.card.groupBy({
      by: ['toUserId'],
      where: {
        status: { in: ['issued', 'redeemed'] },
        createdAt: { gte: since },
      },
      _count: { _all: true },
      orderBy: { _count: { toUserId: 'desc' } },
      take: 5,
    });
    const users = await this.usersFor(groups.map((g) => g.toUserId));
    return groups.map((g) => ({
      user: this.toUser(users, g.toUserId),
      receivedCount: g._count._all,
    }));
  }

  private toCard(
    card: {
      id: string;
      themeId: string;
      fromUserId: string;
      toUserId: string;
      tag: string | null;
      message: string;
      code: string;
      status: string;
      expiresAt: Date | null;
      redeemedAt: Date | null;
      redeemedBy: string | null;
      createdAt: Date;
    },
    users: Map<string, CardUser>,
    themes: Map<string, { id: string; code: string; name: string; color: string; deep: string; frontKey: string | null; slogan: string | null; en: string | null; sort: number }>,
    user: JwtPayload,
  ) {
    const theme = themes.get(card.themeId);
    const isRecipient = card.toUserId === user.sub;
    const notExpired = !card.expiresAt || card.expiresAt.getTime() > Date.now();
    return {
      id: card.id,
      theme: theme
        ? {
            id: theme.id,
            code: theme.code,
            name: theme.name,
            color: theme.color,
            deep: theme.deep,
            frontUrl: null,
            slogan: theme.slogan,
            en: theme.en,
            sort: theme.sort,
          }
        : null,
      from: this.toUser(users, card.fromUserId),
      to: this.toUser(users, card.toUserId),
      tag: (card.tag as CardTag | null) ?? null,
      message: card.message,
      code: card.code,
      status: card.status,
      createdAt: card.createdAt.toISOString(),
      expiresAt: iso(card.expiresAt),
      redeemedAt: iso(card.redeemedAt),
      redeemedBy: card.redeemedBy ? this.toUser(users, card.redeemedBy) : null,
      canRedeem: isRecipient && card.status === 'issued' && notExpired,
      isRecipient,
    };
  }

  private toTheme(theme: {
    id: string;
    code: string;
    name: string;
    color: string;
    deep: string;
    frontKey: string | null;
    slogan: string | null;
    en: string | null;
    sort: number;
  }) {
    return {
      id: theme.id,
      code: theme.code,
      name: theme.name,
      color: theme.color,
      deep: theme.deep,
      frontKey: theme.frontKey,
      frontUrl: null,
      slogan: theme.slogan,
      en: theme.en,
      sort: theme.sort,
    };
  }

  private toUser(users: Map<string, CardUser>, id: string): CardUser {
    return users.get(id) ?? { id, name: '同事', dept: '', avatarUrl: null };
  }

  private async usersFor(ids: string[]): Promise<Map<string, CardUser>> {
    const summaries: Map<string, UserSummary> = await this.directory.usersByIds(ids);
    const map = new Map<string, CardUser>();
    for (const [id, summary] of summaries) {
      map.set(id, {
        id,
        name: summary.name,
        dept: summary.deptName ?? '',
        avatarUrl: null,
      });
    }
    return map;
  }

  private async themesByIds(ids: string[]) {
    const unique = [...new Set(ids)];
    if (unique.length === 0) return new Map();
    const rows = await this.prisma.cardTheme.findMany({ where: { id: { in: unique } } });
    return new Map(rows.map((t) => [t.id, t]));
  }

  private isUniqueViolation(error: unknown): boolean {
    return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
  }

  private notFound(): DomainError {
    return new DomainError('CARD_NOT_FOUND', '卡片不存在或你没有查看权限', undefined, 404);
  }

  private can(user: JwtPayload, permission: Permission): boolean {
    return user.permissions?.includes(permission) ?? false;
  }
}
