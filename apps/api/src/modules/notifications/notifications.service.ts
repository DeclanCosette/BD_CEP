import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { NOTIFICATION_TYPES, type NotificationType } from '@bd/shared';
import { DomainError } from '../../common/errors';
import {
  decodeCursor,
  encodeCursor,
  parseLimit,
} from '../../common/pagination';
import { PrismaService } from '../../infra/prisma.service';
import { RedisService } from '../../infra/redis.service';
import { AuditService } from '../../infra/audit.service';
import type { NotificationListQueryDto, UpdatePreferencesDto } from './dto';

/** 必达类型：不可关闭（审核结果、采纳、候补转正、活动取消、荣誉结果）。 */
export const MANDATORY_TYPES: ReadonlySet<string> = new Set<string>([
  'review.passed',
  'review.rejected',
  'qa.accepted',
  'activity.waitlist',
  'activity.cancelled',
  'honor.result',
]);

export const DEFAULT_QUIET_START = '22:00';
export const DEFAULT_QUIET_END = '08:00';
export const QUIET_TIMEZONE = 'Asia/Shanghai';

const TYPE_SET = new Set<string>(NOTIFICATION_TYPES);
const LINK_PREFIXES = [
  '/news',
  '/forum',
  '/qa',
  '/docs',
  '/resources',
  '/videos',
  '/cards',
  '/care',
  '/honor',
  '/clubs',
  '/kbars',
  '/polls',
  '/festival',
  '/points',
  '/notifications',
  '/home',
];

export interface NotificationCreateInput {
  userId: string;
  type: NotificationType | string;
  title: string;
  body: string;
  link?: string | null;
  channel?: Array<'inapp' | 'wecom'>;
  dedupeKey?: string | null;
  templateVersion?: number;
  /** 为 false 时忽略用户偏好（系统级/管理发起的通知）。 */
  respectPreference?: boolean;
}

export interface NotificationView {
  id: string;
  type: string;
  title: string;
  body: string;
  link: string;
  readAt: string | null;
  createdAt: string;
  channel: Array<'inapp' | 'wecom'>;
  sourceType: string | null;
  sourceId: string | null;
}

export interface NotificationListCursor {
  [key: string]: unknown;
  t: string;
  id: string;
}

export interface NotificationPreferenceView {
  types: Array<{ type: string; enabled: boolean; mandatory: boolean }>;
  quietHours: {
    enabled: boolean;
    start: string;
    end: string;
    timezone: 'Asia/Shanghai';
  };
  version: number;
  updatedAt: string;
}

export interface NotificationListResult {
  items: NotificationView[];
  nextCursor: string | null;
  total?: number;
  unreadCount: number;
}

interface PreferenceRow {
  id: string;
  userId: string;
  type: string;
  enabled: boolean;
  quietStart: string | null;
  quietEnd: string | null;
  updatedAt: Date;
}

@Injectable()
export class NotificationService {
  private readonly logger = new Logger('NotificationService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
    private readonly audit: AuditService,
  ) {}

  // ------------------------------------------------------------------
  // 可复用创建接口（其他模块通过 Outbox 事件或直接注入本 Service）
  // ------------------------------------------------------------------

  /** 幂等创建一条站内信；dedupeKey 冲突时返回已存在记录。 */
  async create(input: NotificationCreateInput): Promise<NotificationView | null> {
    if (!TYPE_SET.has(input.type)) {
      throw new DomainError('NOTIFICATION_PREFERENCE_INVALID', '未知的通知类型', {
        type: input.type,
      });
    }
    if (input.dedupeKey) {
      const existing = await this.prisma.notification.findUnique({
        where: { dedupeKey: input.dedupeKey },
      });
      if (existing) return this.toView(existing);
    }

    if (input.respectPreference !== false) {
      const allowed = await this.isTypeEnabled(input.userId, input.type);
      if (!allowed) return null;
    }

    const channel = input.channel && input.channel.length ? input.channel : ['inapp'];
    try {
      const row = await this.prisma.notification.create({
        data: {
          id: randomUUID(),
          userId: input.userId,
          type: input.type,
          title: truncate(input.title, 40),
          body: truncate(input.body, 60),
          link: sanitizeLink(input.link),
          channel: channel.join(','),
          dedupeKey: input.dedupeKey ?? null,
          templateVersion: input.templateVersion ?? 1,
        },
      });
      await this.invalidateUnread(input.userId);
      return this.toView(row);
    } catch (error) {
      // 并发去重：唯一约束冲突时回查已有记录。
      if (input.dedupeKey) {
        const existing = await this.prisma.notification.findUnique({
          where: { dedupeKey: input.dedupeKey },
        });
        if (existing) return this.toView(existing);
      }
      throw error;
    }
  }

  /** 批量创建（同一事件扇出到多人）；逐条去重，失败不影响其他接收人。 */
  async createMany(inputs: NotificationCreateInput[]): Promise<NotificationView[]> {
    const results: NotificationView[] = [];
    for (const input of inputs) {
      try {
        const created = await this.create(input);
        if (created) results.push(created);
      } catch (error) {
        this.logger.warn(`notification create failed: ${(error as Error).message}`);
      }
    }
    return results;
  }

  // ------------------------------------------------------------------
  // 列表 / 未读数
  // ------------------------------------------------------------------

  async list(userId: string, query: NotificationListQueryDto): Promise<NotificationListResult> {
    const limit = parseLimit(query.limit, 20, 100);
    const types = this.normalizeTypes(query.type);
    const cursor = decodeCursor<NotificationListCursor>(query.cursor);

    const where = {
      userId,
      deletedAt: null,
      ...(query.unread ? { readAt: null } : {}),
      ...(types.length ? { type: { in: types } } : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(cursor.t) } },
              { createdAt: new Date(cursor.t), id: { lt: cursor.id } },
            ],
          }
        : {}),
    };

    const [rows, unreadCount, total] = await Promise.all([
      this.prisma.notification.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      this.countUnread(userId),
      cursor ? Promise.resolve<number | undefined>(undefined) : this.prisma.notification.count({
        where: {
          userId,
          deletedAt: null,
          ...(query.unread ? { readAt: null } : {}),
          ...(types.length ? { type: { in: types } } : {}),
        },
      }),
    ]);

    const page = rows.slice(0, limit);
    const hasMore = rows.length > limit;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ t: last.createdAt.toISOString(), id: last.id } satisfies NotificationListCursor)
        : null;

    return {
      items: page.map((row) => this.toView(row)),
      nextCursor,
      ...(total === undefined ? {} : { total }),
      unreadCount,
    };
  }

  async unreadCount(userId: string): Promise<{ unreadCount: number; updatedAt: string }> {
    return { unreadCount: await this.countUnread(userId), updatedAt: new Date().toISOString() };
  }

  // ------------------------------------------------------------------
  // 已读 / 全部已读 / 删除
  // ------------------------------------------------------------------

  async markRead(userId: string, id: string): Promise<{ id: string; readAt: string; unreadCount: number }> {
    const row = await this.prisma.notification.findFirst({
      where: { id, userId, deletedAt: null },
    });
    if (!row) {
      throw new DomainError('NOTIFICATION_NOT_FOUND', '通知不存在或无权查看', { notificationId: id }, 404);
    }

    let readAt = row.readAt;
    if (!readAt) {
      const updated = await this.prisma.notification.update({
        where: { id },
        data: { readAt: new Date() },
      });
      readAt = updated.readAt;
      await this.invalidateUnread(userId);
    }

    return {
      id,
      readAt: (readAt ?? new Date()).toISOString(),
      unreadCount: await this.countUnread(userId),
    };
  }

  async readAll(
    userId: string,
    before?: string,
  ): Promise<{ updatedCount: number; unreadCount: number; readAt: string }> {
    const cutoff = before ? new Date(before) : new Date();
    if (Number.isNaN(cutoff.getTime()) || cutoff.getTime() > Date.now() + 1000) {
      throw new DomainError('NOTIFICATION_INVALID_TIME_RANGE', '全部已读时间不合法', { before }, 422);
    }

    const readAt = new Date();
    const result = await this.prisma.notification.updateMany({
      where: {
        userId,
        readAt: null,
        deletedAt: null,
        createdAt: { lte: cutoff },
      },
      data: { readAt },
    });
    if (result.count > 0) await this.invalidateUnread(userId);

    return {
      updatedCount: result.count,
      unreadCount: await this.countUnread(userId),
      readAt: readAt.toISOString(),
    };
  }

  async remove(userId: string, id: string): Promise<void> {
    const row = await this.prisma.notification.findFirst({
      where: { id, userId },
    });
    if (!row) {
      throw new DomainError('NOTIFICATION_NOT_FOUND', '通知不存在或无权查看', { notificationId: id }, 404);
    }
    if (!row.deletedAt) {
      await this.prisma.notification.update({
        where: { id },
        data: { deletedAt: new Date() },
      });
      await this.invalidateUnread(userId);
    }
  }

  // ------------------------------------------------------------------
  // 偏好
  // ------------------------------------------------------------------

  async getPreferences(userId: string): Promise<NotificationPreferenceView> {
    const rows = (await this.prisma.notificationPreference.findMany({
      where: { userId },
      orderBy: { type: 'asc' },
    })) as PreferenceRow[];

    const map = new Map(rows.map((row) => [row.type, row.enabled]));
    // 模型无 quiet_enabled 列：用空字符串标记“已关闭”，null 表示未设置。
    const quietRow = rows.find((row) => row.quietStart !== null || row.quietEnd !== null);
    const quietEnabled = quietRow ? quietRow.quietStart !== '' : true;
    const updatedAt = rows.reduce<Date | null>(
      (latest, row) => (!latest || row.updatedAt > latest ? row.updatedAt : latest),
      null,
    );

    return {
      types: NOTIFICATION_TYPES.map((type) => ({
        type,
        enabled: MANDATORY_TYPES.has(type) ? true : map.get(type) ?? true,
        mandatory: MANDATORY_TYPES.has(type),
      })),
      quietHours: {
        enabled: quietEnabled,
        start: quietEnabled ? quietRow?.quietStart || DEFAULT_QUIET_START : DEFAULT_QUIET_START,
        end: quietEnabled ? quietRow?.quietEnd || DEFAULT_QUIET_END : DEFAULT_QUIET_END,
        timezone: QUIET_TIMEZONE,
      },
      version: updatedAt ? updatedAt.getTime() : 0,
      updatedAt: (updatedAt ?? new Date()).toISOString(),
    };
  }

  async updatePreferences(
    userId: string,
    dto: UpdatePreferencesDto,
    expectedVersion?: number,
  ): Promise<NotificationPreferenceView> {
    const current = await this.getPreferences(userId);
    if (expectedVersion !== undefined && expectedVersion !== current.version) {
      throw new DomainError('CONFLICT_VERSION', '通知偏好已被修改，请刷新后重试', {
        expectedVersion,
        currentVersion: current.version,
      }, 409);
    }

    const changes = dto.types ?? [];
    for (const change of changes) {
      if (!TYPE_SET.has(change.type)) {
        throw new DomainError('NOTIFICATION_PREFERENCE_INVALID', '未知的通知类型', { type: change.type }, 422);
      }
      if (MANDATORY_TYPES.has(change.type) && change.enabled === false) {
        throw new DomainError('NOTIFICATION_TYPE_REQUIRED', '此类通知不可关闭', { type: change.type }, 422);
      }
    }

    const nextStart = dto.quietHours?.start ?? current.quietHours.start;
    const nextEnd = dto.quietHours?.end ?? current.quietHours.end;
    if (nextStart === nextEnd) {
      throw new DomainError('NOTIFICATION_INVALID_TIME_RANGE', '免打扰起止时间不能相同', {
        start: nextStart,
        end: nextEnd,
      }, 422);
    }
    const quietEnabled = dto.quietHours?.enabled ?? current.quietHours.enabled;

    // 模型按 (userId,type) 存开关；静默时段冗余写在各行上，便于无额外表时持久化。
    const enabledMap = new Map(current.types.map((item) => [item.type, item.enabled]));
    for (const change of changes) enabledMap.set(change.type, change.enabled);

    const updatedAt = new Date();
    const quietStartValue = quietEnabled ? nextStart : '';
    const quietEndValue = quietEnabled ? nextEnd : '';
    await this.prisma.$transaction(
      NOTIFICATION_TYPES.map((type) =>
        this.prisma.notificationPreference.upsert({
          where: { userId_type: { userId, type } },
          create: {
            id: randomUUID(),
            userId,
            type,
            enabled: MANDATORY_TYPES.has(type) ? true : enabledMap.get(type) ?? true,
            quietStart: quietStartValue,
            quietEnd: quietEndValue,
          },
          update: {
            enabled: MANDATORY_TYPES.has(type) ? true : enabledMap.get(type) ?? true,
            quietStart: quietStartValue,
            quietEnd: quietEndValue,
          },
        }),
      ),
    );

    return {
      ...current,
      types: current.types.map((item) => ({
        ...item,
        enabled: item.mandatory ? true : enabledMap.get(item.type) ?? item.enabled,
      })),
      quietHours: {
        enabled: quietEnabled,
        start: nextStart,
        end: nextEnd,
        timezone: QUIET_TIMEZONE,
      },
      version: updatedAt.getTime(),
      updatedAt: updatedAt.toISOString(),
    };
  }

  async isTypeEnabled(userId: string, type: string): Promise<boolean> {
    if (MANDATORY_TYPES.has(type)) return true;
    const row = await this.prisma.notificationPreference.findUnique({
      where: { userId_type: { userId, type } },
    });
    return row ? row.enabled : true;
  }

  // ------------------------------------------------------------------
  // Outbox 消费（notification.requested）
  // ------------------------------------------------------------------

  /**
   * 拉取并处理 Outbox 中的 notification.requested 事件。
   * 由定时轮询或管理端点手动触发；不引入 BullMQ。
   */
  async processOutbox(limit = 50): Promise<{ processed: number; failed: number; dead: number }> {
    const now = new Date();
    const rows = await this.prisma.outbox.findMany({
      where: {
        eventType: 'notification.requested',
        status: { in: ['pending', 'failed'] },
        OR: [{ nextRetryAt: null }, { nextRetryAt: { lte: now } }],
      },
      orderBy: { createdAt: 'asc' },
      take: Math.min(Math.max(limit, 1), 200),
    });

    let processed = 0;
    let failed = 0;
    let dead = 0;

    for (const row of rows) {
      try {
        await this.prisma.outbox.update({
          where: { id: row.id },
          data: { status: 'sending' },
        });
        const count = await this.consumeRequestedEvent(row.payload as Record<string, unknown>);
        await this.prisma.outbox.update({
          where: { id: row.id },
          data: { status: 'sent', processedAt: new Date(), lastError: null },
        });
        processed += count;
      } catch (error) {
        const retryCount = row.retryCount + 1;
        const isDead = retryCount >= 3;
        const backoffMinutes = retryCount === 1 ? 1 : retryCount === 2 ? 5 : 15;
        await this.prisma.outbox.update({
          where: { id: row.id },
          data: {
            status: isDead ? 'dead' : 'failed',
            retryCount,
            nextRetryAt: isDead ? null : new Date(Date.now() + backoffMinutes * 60_000),
            lastError: (error as Error).message.slice(0, 500),
          },
        });
        if (isDead) dead += 1;
        else failed += 1;
      }
    }

    return { processed, failed, dead };
  }

  private async consumeRequestedEvent(payload: Record<string, unknown>): Promise<number> {
    const envelope = payload as { data?: Record<string, unknown> };
    const data = envelope.data ?? payload;
    const type = String(data.type ?? '');
    if (!TYPE_SET.has(type)) {
      throw new Error(`unknown notification type: ${type}`);
    }

    const userIds = this.collectUserIds(data);
    if (userIds.length === 0) return 0;

    const eventId = String(data.eventId ?? (payload as { eventId?: string }).eventId ?? '');
    const baseKey = String(data.dedupeKey ?? '');
    const title = String(data.title ?? '');
    const body = String(data.body ?? '');
    const link = typeof data.link === 'string' ? data.link : null;
    const channel = this.normalizeChannel(data.channel);

    let count = 0;
    for (const userId of userIds) {
      const dedupeKey = baseKey
        ? userIds.length === 1
          ? baseKey
          : `${baseKey}:${userId}`
        : eventId
          ? `${type}:${eventId}:${userId}`
          : null;
      const created = await this.create({
        userId,
        type,
        title,
        body,
        link,
        channel,
        dedupeKey,
      });
      if (created) count += 1;
    }
    return count;
  }

  private collectUserIds(data: Record<string, unknown>): string[] {
    const ids: string[] = [];
    if (typeof data.userId === 'string' && data.userId) ids.push(data.userId);
    if (typeof data.recipientId === 'string' && data.recipientId) ids.push(data.recipientId);
    if (Array.isArray(data.userIds)) {
      for (const id of data.userIds) if (typeof id === 'string' && id) ids.push(id);
    }
    return [...new Set(ids)];
  }

  private normalizeChannel(value: unknown): Array<'inapp' | 'wecom'> {
    if (Array.isArray(value)) {
      const channels = value.filter((item): item is 'inapp' | 'wecom' => item === 'inapp' || item === 'wecom');
      if (channels.length) return channels;
    }
    if (value === 'wecom') return ['wecom'];
    return ['inapp'];
  }

  // ------------------------------------------------------------------
  // 内部工具
  // ------------------------------------------------------------------

  async countUnread(userId: string): Promise<number> {
    const key = `notification:unread:${userId}`;
    const cached = await this.redis.get(key);
    if (cached !== null) {
      const parsed = Number(cached);
      if (Number.isFinite(parsed)) return parsed;
    }
    const count = await this.prisma.notification.count({
      where: { userId, readAt: null, deletedAt: null },
    });
    await this.redis.set(key, String(count), 300);
    return count;
  }

  async invalidateUnread(userId: string): Promise<void> {
    await this.redis.del(`notification:unread:${userId}`);
  }

  private normalizeTypes(raw: string | string[] | undefined): string[] {
    if (!raw) return [];
    const list = (Array.isArray(raw) ? raw : [raw])
      .flatMap((item) => String(item).split(','))
      .map((item) => item.trim())
      .filter(Boolean);
    const invalid = list.filter((item) => !TYPE_SET.has(item));
    if (invalid.length) {
      throw new DomainError('NOTIFICATION_PREFERENCE_INVALID', '未知的通知类型', { types: invalid }, 422);
    }
    return [...new Set(list)];
  }

  private toView(row: {
    id: string;
    type: string;
    title: string;
    body: string;
    link: string | null;
    readAt: Date | null;
    createdAt: Date;
    channel: string;
  }): NotificationView {
    return {
      id: row.id,
      type: row.type,
      title: row.title,
      body: row.body,
      link: row.link ?? '',
      readAt: row.readAt ? row.readAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
      channel: this.parseChannel(row.channel),
      sourceType: null,
      sourceId: null,
    };
  }

  private parseChannel(value: string): Array<'inapp' | 'wecom'> {
    const channels = value
      .split(',')
      .map((item) => item.trim())
      .filter((item): item is 'inapp' | 'wecom' => item === 'inapp' || item === 'wecom');
    return channels.length ? channels : ['inapp'];
  }
}

function truncate(text: string, max: number): string {
  const value = (text ?? '').replace(/\s+/g, ' ').trim();
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

/** 只允许站内路径；拒绝 http(s)://、//、javascript: 等。 */
function sanitizeLink(link?: string | null): string | null {
  if (!link) return null;
  const value = link.trim();
  if (!value.startsWith('/') || value.startsWith('//')) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(value)) return null;
  if (!LINK_PREFIXES.some((prefix) => value === prefix || value.startsWith(`${prefix}/`) || value.startsWith(`${prefix}?`))) {
    return null;
  }
  return value;
}

export type { NotificationType };
