import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  AdminAnniversaryQueryDto,
  AdminClaimQueryDto,
  AnniversaryDetailQueryDto,
  CareOverviewQueryDto,
  ClaimPackageDto,
  CreateCarePackageDto,
  CreateWishDto,
  PackageBoardQueryDto,
  PopupSeenDto,
  SendCoffeeDto,
  UpdateCareConfigDto,
  UpdateCarePackageDto,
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

interface CareConfig {
  anniversaryPopupEnabled: boolean;
  wishWallReadOnly: boolean;
  coffeeCapPerEvent: number;
  overtimeCareEnabled: boolean;
}

type WallTier = 'all' | '1' | '3' | '5' | '10';
type TierCode = 'sprout' | 'growth' | 'peer' | 'decade';
type PackageState = 'locked' | 'available' | 'claimed' | 'expired' | 'unavailable';

const CONFIG_KEY = 'care.config';
const VISIBLE_EVENT_STATUS = ['active', 'published'];
const TIERS: Array<{ code: TierCode; name: string; color: string; minYears: number; maxYears: number | null }> = [
  { code: 'sprout', name: '新芽', color: '#5C7387', minYears: 0, maxYears: 2 },
  { code: 'growth', name: '成长', color: '#A8542F', minYears: 3, maxYears: 4 },
  { code: 'peer', name: '同行', color: '#4F6247', minYears: 5, maxYears: 9 },
  { code: 'decade', name: '十年', color: '#8A5A2B', minYears: 10, maxYears: null },
];
const TIER_TAB: Record<Exclude<WallTier, 'all'>, [number, number | null]> = {
  '1': [0, 2],
  '3': [3, 4],
  '5': [5, 9],
  '10': [10, null],
};
const GIFT_SAMPLES = [
  { years: 1, title: '1 年', description: '新芽徽章 + 手写卡' },
  { years: 3, title: '3 年', description: '定制马克杯 + 徽章' },
  { years: 5, title: '5 年', description: '额外 1 天年陈假 + 礼物' },
  { years: 10, title: '10 年', description: '十年纪念金 + 家庭日' },
];
const QUOTES = [
  '谢谢你把这一段日子，写进了半岛的故事里。',
  '时间看见每一次认真，也记得每一份温柔。',
  '愿你在新的年岁里，继续做喜欢的事，遇见值得的人。',
  '一路走来，辛苦也值得；往后日子，慢慢发光。',
  '把复杂留给自己，把简单留给客户。',
  '同行的日子有光，愿你被工作与生活好好接住。',
];
const DEFAULT_CONFIG: CareConfig = {
  anniversaryPopupEnabled: true,
  wishWallReadOnly: false,
  coffeeCapPerEvent: 20,
  overtimeCareEnabled: true,
};

const SHANGHAI_OFFSET = 8 * 60 * 60 * 1000;
const pad = (n: number): string => String(n).padStart(2, '0');

function shanghaiParts(now = new Date()) {
  const d = new Date(now.getTime() + SHANGHAI_OFFSET);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
    hour: d.getUTCHours(),
    minute: d.getUTCMinutes(),
  };
}

function todayStr(now = new Date()): string {
  const p = shanghaiParts(now);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

function shanghaiDayRange(dateStr: string): { start: Date; end: Date } {
  const [y, m, d] = dateStr.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, d) - SHANGHAI_OFFSET);
  return { start, end: new Date(start.getTime() + 24 * 60 * 60 * 1000) };
}

function monthRange(monthStr: string): { start: Date; end: Date } {
  const [y, m] = monthStr.split('-').map(Number);
  const start = new Date(Date.UTC(y, m - 1, 1) - SHANGHAI_OFFSET);
  const end = new Date(Date.UTC(m === 12 ? y + 1 : y, m === 12 ? 0 : m, 1) - SHANGHAI_OFFSET);
  return { start, end };
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function parseWindow(raw: string | null | undefined): { start: string; end: string } | null {
  if (!raw) return null;
  const match = raw.match(/([01]\d|2[0-3]):[0-5]\d\s*[-~—至]\s*([01]\d|2[0-3]):[0-5]\d/);
  if (!match) return null;
  const [start, end] = raw.split(/\s*[-~—至]\s*/);
  return { start, end };
}

function tierOf(years: number) {
  return TIERS.find((t) => years >= t.minYears && (t.maxYears === null || years <= t.maxYears)) ?? TIERS[0];
}

function yearsSince(hireDate: Date, now = new Date()): number {
  const hire = shanghaiParts(hireDate);
  const current = shanghaiParts(now);
  let years = current.year - hire.year;
  if (current.month < hire.month || (current.month === hire.month && current.day < hire.day)) {
    years -= 1;
  }
  return Math.max(0, years);
}

function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

function quoteForUser(userId: string): string {
  let hash = 0;
  for (let i = 0; i < userId.length; i++) hash = (hash * 31 + userId.charCodeAt(i)) >>> 0;
  return QUOTES[hash % QUOTES.length];
}

function timeOnDay(dateStr: string, hhmm: string): Date {
  return new Date(`${dateStr}T${hhmm}:00+08:00`);
}

function birthdayEventId(userId: string, now = new Date()): string {
  const p = shanghaiParts(now);
  return `birthday:${userId}:${p.year}-${pad(p.month)}`;
}

function validateWishText(raw: string): string {
  const text = raw.trim();
  if (!text) throw new DomainError('VALIDATION_FAILED', '祝福内容不能为空', undefined, 422);
  if (/https?:\/\//i.test(text) || /\b1[3-9]\d{9}\b/.test(text)) {
    throw new DomainError('VALIDATION_FAILED', '祝福内容不能包含链接或联系方式', undefined, 422);
  }
  const lines = text.split(/\n+/).filter((line) => line.trim().length > 0);
  if (lines.length > 3) {
    throw new DomainError('VALIDATION_FAILED', '祝福最多 3 段', undefined, 422);
  }
  return text;
}

@Injectable()
export class CareService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------------------------------------------------------- overview

  async overview(query: CareOverviewQueryDto, user: JwtPayload) {
    const tier = (query.tier ?? 'all') as WallTier;
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const now = new Date();
    const today = todayStr(now);
    const todayRange = shanghaiDayRange(today);
    const p = shanghaiParts(now);
    const monthKey = `${p.year}-${pad(p.month)}`;
    const config = await this.loadConfig();
    await this.ensureTodayAnniversaryEvents(now, todayRange);

    const [viewerSummary, viewerUser] = await Promise.all([
      this.directory.userSummary(user.sub),
      this.prisma.user.findUnique({ where: { id: user.sub }, select: { hireDate: true } }),
    ]);

    const [heroEvent, viewerEvent] = await Promise.all([
      this.prisma.anniversaryEvent.findFirst({
        where: {
          date: { gte: todayRange.start, lt: todayRange.end },
          status: { in: VISIBLE_EVENT_STATUS },
        },
        orderBy: [{ year: 'desc' }, { createdAt: 'asc' }],
      }),
      this.prisma.anniversaryEvent.findFirst({
        where: {
          userId: user.sub,
          date: { gte: todayRange.start, lt: todayRange.end },
          status: { in: VISIBLE_EVENT_STATUS },
        },
      }),
    ]);

    const [hero, nextAnniversary, wall, packages, wishes, sidebar] = await Promise.all([
      this.buildHero(heroEvent, config, user),
      this.buildNextAnniversary(now, todayRange),
      this.buildWall(tier, skip, limit, now),
      this.buildPackageBoard(today, now, config, user),
      this.buildWishPage(heroEvent?.id ?? null, user, config, undefined, undefined),
      this.buildSidebar(monthKey, user, now),
    ]);

    return {
      generatedAt: now.toISOString(),
      viewer: {
        id: user.sub,
        displayName: viewerSummary?.name ?? '同事',
        avatarUrl: null,
        department: viewerSummary?.deptName ?? '',
        hireYear: viewerUser?.hireDate ? shanghaiParts(viewerUser.hireDate).year : null,
      },
      hero,
      nextAnniversary,
      viewerAnniversary: viewerEvent
        ? {
            eventId: viewerEvent.id,
            years: viewerEvent.year,
            tier: tierOf(viewerEvent.year),
            quote: viewerEvent.quote ?? '',
            wishCount: await this.prisma.anniversaryWish.count({
              where: { eventId: viewerEvent.id, deletedAt: null },
            }),
            coffeeCount: await this.prisma.coffeeGift.count({ where: { eventId: viewerEvent.id } }),
            popupSeen: viewerEvent.popupSeenAt !== null,
          }
        : null,
      wishes,
      wall,
      packages,
      sidebar,
      config,
    };
  }

  async getAnniversary(id: string, query: AnniversaryDetailQueryDto, user: JwtPayload) {
    const event = await this.requireVisibleEvent(id);
    const config = await this.loadConfig();
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const [summary, targetUser, coffeeCount, sent, wishTotal] = await Promise.all([
      this.directory.userSummary(event.userId),
      this.prisma.user.findUnique({ where: { id: event.userId }, select: { hireDate: true } }),
      this.prisma.coffeeGift.count({ where: { eventId: event.id } }),
      this.prisma.coffeeGift.findUnique({
        where: { eventId_fromUserId: { eventId: event.id, fromUserId: user.sub } },
      }),
      this.prisma.anniversaryWish.count({ where: { eventId: event.id, deletedAt: null } }),
    ]);

    const wishes = await this.buildWishPage(event.id, user, config, skip, limit);

    return {
      event: {
        id: event.id,
        userId: event.userId,
        displayName: summary?.name ?? '同事',
        avatarUrl: null,
        department: summary?.deptName ?? '',
        position: summary?.title ?? '',
        hireDate: targetUser?.hireDate ? targetUser.hireDate.toISOString().slice(0, 10) : null,
        years: event.year,
        tier: tierOf(event.year),
        quote: event.quote ?? '',
        date: event.date.toISOString().slice(0, 10),
        wishCount: wishTotal,
        coffeeCount,
      },
      wishes,
      coffee: {
        remaining: Math.max(0, config.coffeeCapPerEvent - coffeeCount),
        sentByMe: Boolean(sent),
        cap: config.coffeeCapPerEvent,
      },
    };
  }

  // ------------------------------------------------------------------ wishes

  async createWish(eventId: string, dto: CreateWishDto, user: JwtPayload, meta: RequestMeta) {
    const event = await this.requireVisibleEvent(eventId);
    const config = await this.loadConfig();
    if (config.wishWallReadOnly) {
      throw new DomainError('CARE_WISH_WALL_READONLY', '祝福墙暂时只读', undefined, 403);
    }

    const text = validateWishText(dto.text);
    await this.assertWishAllowed(event.id, user.sub, text);

    const wish = await this.prisma.anniversaryWish.create({
      data: { eventId: event.id, userId: user.sub, text },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'care.wish.created',
      targetType: 'anniversary_wish',
      targetId: wish.id,
      after: { eventId: event.id, authorId: user.sub, length: text.length },
      ...meta,
    });
    await this.outbox.publish('care.wish.created', { wishId: wish.id, eventId: event.id, authorId: user.sub }, user.sub);

    return this.toWish(wish, user);
  }

  // ---------------------------------------------------------- birthday wishes

  async birthdayWishes(userId: string, user: JwtPayload) {
    const eventId = birthdayEventId(userId);
    const config = await this.loadConfig();
    const rows = await this.prisma.anniversaryWish.findMany({
      where: { eventId, deletedAt: null },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    const summaries = await this.directory.usersByIds(rows.map((row) => row.userId));
    const canModerate = this.can(user, 'care.manage') && this.isAdmin(user);
    const items = rows.map((wish) => ({
      id: wish.id,
      eventId: wish.eventId,
      author: {
        id: wish.userId,
        displayName: summaries.get(wish.userId)?.name ?? '同事',
        avatarUrl: null,
      },
      text: wish.text,
      createdAt: wish.createdAt.toISOString(),
      canDelete: wish.userId === user.sub || canModerate,
    }));
    return {
      items,
      total: items.length,
      readOnly: config.wishWallReadOnly,
      canCreate: !config.wishWallReadOnly && this.can(user, 'care.wish.create'),
    };
  }

  async createBirthdayWish(userId: string, dto: CreateWishDto, user: JwtPayload, meta: RequestMeta) {
    const config = await this.loadConfig();
    if (config.wishWallReadOnly) {
      throw new DomainError('CARE_WISH_WALL_READONLY', '祝福墙暂时只读', undefined, 403);
    }

    const now = new Date();
    const target = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!target || target.deletedAt) {
      throw new DomainError('NOT_FOUND', '寿星不存在', undefined, 404);
    }
    if (target.status !== 'active') {
      throw new DomainError('VALIDATION_FAILED', '该同事当前不在职，无法送出生日祝福', undefined, 422);
    }
    const p = shanghaiParts(now);
    const birthday = target.birthday ? shanghaiParts(target.birthday) : null;
    if (!target.birthdayVisible || !birthday || birthday.month !== p.month) {
      throw new DomainError('VALIDATION_FAILED', '本月不是 TA 的生日，无法送出生日祝福', undefined, 422);
    }

    const text = validateWishText(dto.text);
    const eventId = birthdayEventId(userId, now);
    await this.assertWishAllowed(eventId, user.sub, text);

    const wish = await this.prisma.anniversaryWish.create({
      data: { eventId, userId: user.sub, text },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'care.birthday_wish.created',
      targetType: 'anniversary_wish',
      targetId: wish.id,
      after: { eventId, targetUserId: userId, authorId: user.sub, length: text.length },
      ...meta,
    });
    await this.outbox.publish(
      'care.birthday_wish.created',
      { wishId: wish.id, eventId, targetUserId: userId, authorId: user.sub },
      user.sub,
    );

    return this.toWish(wish, user);
  }

  async deleteWish(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    const wish = await this.prisma.anniversaryWish.findUnique({ where: { id } });
    if (!wish || wish.deletedAt) return; // 幂等
    const canModerate = this.can(user, 'care.manage') && this.isAdmin(user);
    if (wish.userId !== user.sub && !canModerate) {
      throw new DomainError('CARE_WISH_NOT_OWNER', '只能删除本人祝福', undefined, 403);
    }

    await this.prisma.anniversaryWish.update({
      where: { id: wish.id },
      data: { deletedAt: new Date() },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'care.wish.deleted',
      targetType: 'anniversary_wish',
      targetId: wish.id,
      before: { eventId: wish.eventId, authorId: wish.userId },
      ...meta,
    });
  }

  // ------------------------------------------------------------------ coffee

  async sendCoffee(eventId: string, dto: SendCoffeeDto, user: JwtPayload, meta: RequestMeta) {
    const event = await this.requireVisibleEvent(eventId);
    const config = await this.loadConfig();

    if (dto.toUserId !== event.userId) {
      throw new DomainError('VALIDATION_FAILED', '收件人必须为年陈主角', undefined, 422);
    }
    if (dto.toUserId === user.sub) {
      throw new DomainError('CARE_COFFEE_SELF', '不能给自己送咖啡', undefined, 422);
    }

    const { start } = shanghaiDayRange(todayStr());
    const sentToday = await this.prisma.coffeeGift.count({
      where: { fromUserId: user.sub, createdAt: { gte: start } },
    });
    if (sentToday >= 10) {
      throw new DomainError('RATE_LIMITED', '今日送咖啡次数已达上限', undefined, 429);
    }

    const existing = await this.prisma.coffeeGift.findUnique({
      where: { eventId_fromUserId: { eventId: event.id, fromUserId: user.sub } },
    });
    if (existing) {
      throw new DomainError('CARE_COFFEE_ALREADY_SENT', '你已经给 TA 送过咖啡了', undefined, 409);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const sent = await tx.coffeeGift.count({ where: { eventId: event.id } });
      if (sent >= config.coffeeCapPerEvent) {
        throw new DomainError('CARE_COFFEE_LIMIT_REACHED', '咖啡券额度已用完', undefined, 409);
      }
      const gift = await tx.coffeeGift.create({
        data: { eventId: event.id, fromUserId: user.sub, toUserId: dto.toUserId },
      });
      return { gift, remaining: config.coffeeCapPerEvent - sent - 1 };
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'care.coffee.sent',
      targetType: 'coffee_gift',
      targetId: result.gift.id,
      after: { eventId: event.id, fromUser: user.sub, toUser: dto.toUserId, remaining: result.remaining },
      ...meta,
    });
    await this.outbox.publish(
      'care.coffee.sent',
      { eventId: event.id, fromUserId: user.sub, toUserId: dto.toUserId, remaining: result.remaining },
      user.sub,
    );
    await this.notify(
      dto.toUserId,
      'care.coffee',
      '收到一杯咖啡',
      `${user.sub} 给你送了一杯咖啡`,
      `/care?event=${event.id}`,
    );

    return {
      id: result.gift.id,
      eventId: event.id,
      fromUserId: user.sub,
      toUserId: dto.toUserId,
      message: dto.message ?? null,
      createdAt: result.gift.createdAt.toISOString(),
      remaining: result.remaining,
    };
  }

  // ---------------------------------------------------------------- packages

  async packages(query: PackageBoardQueryDto, user: JwtPayload) {
    const today = todayStr();
    if (query.date && query.date !== today) {
      throw new DomainError('VALIDATION_FAILED', '仅允许查询今天的关怀包', undefined, 422);
    }
    const config = await this.loadConfig();
    return this.buildPackageBoard(today, new Date(), config, user);
  }

  /** 今日关怀卡：生日与入司纪念（首页/关怀页共用）。 */
  async cards(user: JwtPayload) {
    const now = new Date();
    const today = todayStr(now);
    const { start, end } = shanghaiDayRange(today);
    const items: Array<{
      id: string;
      kind: 'birthday' | 'anniversary';
      title: string;
      displayName: string;
      avatarUrl: string | null;
      date: string;
      daysUntil?: number;
      message?: string;
    }> = [];

    const [birthdayUsers, events] = await Promise.all([
      this.prisma.user.findMany({
        where: { status: 'active', deletedAt: null, birthday: { not: null }, birthdayVisible: true },
        select: { id: true, name: true, birthday: true },
      }),
      this.prisma.anniversaryEvent.findMany({
        where: { date: { gte: start, lt: end }, status: { in: VISIBLE_EVENT_STATUS } },
        orderBy: [{ year: 'desc' }],
      }),
    ]);

    const p = shanghaiParts(now);
    for (const person of birthdayUsers) {
      if (!person.birthday) continue;
      const b = shanghaiParts(person.birthday);
      if (b.month !== p.month || b.day !== p.day) continue;
      items.push({
        id: `birthday:${person.id}`,
        kind: 'birthday',
        title: '生日快乐',
        displayName: person.name,
        avatarUrl: null,
        date: today,
        daysUntil: 0,
        message: '愿新的一岁，所愿皆成。',
      });
    }

    const summaries = await this.directory.usersByIds(events.map((event) => event.userId));
    for (const event of events) {
      items.push({
        id: `anniversary:${event.id}`,
        kind: 'anniversary',
        title: `${event.year} 周年快乐`,
        displayName: summaries.get(event.userId)?.name ?? '同事',
        avatarUrl: null,
        date: today,
        daysUntil: 0,
        message: event.quote ?? `感谢 ${event.year} 年的同行。`,
      });
    }

    void user;
    return { items };
  }

  /** 我的领取记录（游标分页）。 */
  async myClaims(user: JwtPayload, query: AnniversaryDetailQueryDto) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where: Prisma.CareClaimWhereInput = { userId: user.sub };
    const [rows, total] = await Promise.all([
      this.prisma.careClaim.findMany({
        where,
        orderBy: [{ claimedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.careClaim.count({ where }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const packages = await this.prisma.carePackage.findMany({
      where: { id: { in: page.map((claim) => claim.packageId) } },
    });
    const packageMap = new Map(packages.map((pkg) => [pkg.id, pkg]));

    const items = page.map((claim) => {
      const pkg = packageMap.get(claim.packageId);
      return {
        id: claim.id,
        packageId: claim.packageId,
        packageName: pkg?.name ?? claim.packageId,
        date: claim.date,
        claimedAt: claim.claimedAt.toISOString(),
        value: pkg?.value ?? '',
        attendanceVerified: claim.attendanceRef !== null,
        state: 'claimed',
      };
    });

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  /** 单个关怀包详情（含今日状态）。 */
  async getPackage(id: string, user: JwtPayload) {
    const pkg = await this.prisma.carePackage.findUnique({ where: { id } });
    if (!pkg) throw new DomainError('CARE_PACKAGE_NOT_FOUND', '关怀包不存在或已停用', undefined, 404);
    const today = todayStr();
    const config = await this.loadConfig();
    const [claim, attendance] = await Promise.all([
      this.prisma.careClaim.findUnique({
        where: { userId_packageId_date: { userId: user.sub, packageId: pkg.id, date: today } },
      }),
      this.attendanceVerified(user.sub, today),
    ]);
    const state = this.toPackageItem(pkg, claim, today, new Date(), config, attendance);
    return { ...this.packageView(pkg), ...state };
  }

  /** 管理端：全部关怀包（含停用）。 */
  async adminPackages() {
    const rows = await this.prisma.carePackage.findMany({
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    });
    return pageResult(
      rows.map((pkg) => ({ ...this.packageView(pkg), etag: `W/"care-package-${pkg.id}"` })),
      null,
      rows.length,
    );
  }

  async claimPackage(packageId: string, dto: ClaimPackageDto, user: JwtPayload, meta: RequestMeta) {
    const today = todayStr();
    if (dto.date !== today) {
      throw new DomainError('VALIDATION_FAILED', '仅允许领取今天的关怀包', undefined, 422);
    }
    const config = await this.loadConfig();

    const pkg = await this.prisma.carePackage.findUnique({ where: { id: packageId } });
    if (!pkg) throw new DomainError('CARE_PACKAGE_NOT_FOUND', '关怀包不存在或已停用', undefined, 404);
    if (!config.overtimeCareEnabled || !pkg.active) {
      throw new DomainError('CARE_PACKAGE_DISABLED', '关怀包已停用', undefined, 409);
    }

    const window = parseWindow(pkg.timeWindow);
    const now = new Date();
    const start = window ? timeOnDay(today, window.start) : null;
    const end = window ? timeOnDay(today, window.end) : null;
    if (!start || !end || now < start) {
      throw new DomainError('CARE_PACKAGE_WINDOW_CLOSED', '未到可领取时间', undefined, 409);
    }
    if (now > end) {
      throw new DomainError('CARE_PACKAGE_WINDOW_CLOSED', '领取时间窗已结束', undefined, 409);
    }
    if (!(await this.attendanceVerified(user.sub, today))) {
      throw new DomainError('CARE_ATTENDANCE_REQUIRED', '当日无有效加班打卡', undefined, 403);
    }

    const existing = await this.prisma.careClaim.findUnique({
      where: { userId_packageId_date: { userId: user.sub, packageId: pkg.id, date: today } },
    });
    if (existing) {
      throw new DomainError('CARE_PACKAGE_ALREADY_CLAIMED', '今天已经领过该关怀包', undefined, 409);
    }

    const { start: dayStart } = shanghaiDayRange(today);
    const claimedToday = await this.prisma.careClaim.count({
      where: { userId: user.sub, claimedAt: { gte: dayStart } },
    });
    if (claimedToday >= 10) {
      throw new DomainError('RATE_LIMITED', '今日领取次数已达上限', undefined, 429);
    }

    let claim;
    try {
      claim = await this.prisma.careClaim.create({
        data: { userId: user.sub, packageId: pkg.id, date: today },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new DomainError('CARE_PACKAGE_ALREADY_CLAIMED', '今天已经领过该关怀包', undefined, 409);
      }
      throw error;
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'care.package.claimed',
      targetType: 'care_claim',
      targetId: claim.id,
      after: { packageId: pkg.id, userId: user.sub, date: today, claimId: claim.id },
      ...meta,
    });
    await this.outbox.publish(
      'care.package.claimed',
      { claimId: claim.id, packageId: pkg.id, userId: user.sub, date: today },
      user.sub,
    );

    return {
      id: claim.id,
      packageId: pkg.id,
      packageName: pkg.name,
      date: today,
      claimedAt: claim.claimedAt.toISOString(),
      value: pkg.value ?? '',
      attendanceVerified: true,
      state: 'claimed' as const,
    };
  }

  async markPopupSeen(eventId: string, dto: PopupSeenDto, user: JwtPayload, meta: RequestMeta): Promise<void> {
    const event = await this.requireVisibleEvent(eventId);
    if (event.userId !== user.sub) {
      throw new DomainError('FORBIDDEN_ROLE', '只能标记本人的入司日弹窗', undefined, 403);
    }
    if (event.popupSeenAt) return;
    const seenAt = dto.seenAt ? new Date(dto.seenAt) : new Date();
    if (Number.isNaN(seenAt.getTime())) {
      throw new DomainError('VALIDATION_FAILED', 'seenAt 格式无效', undefined, 422);
    }
    await this.prisma.anniversaryEvent.update({
      where: { id: event.id },
      data: { popupSeenAt: seenAt },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'care.popup.seen',
      targetType: 'anniversary_event',
      targetId: event.id,
      after: { eventId: event.id, userId: user.sub, seenAt: seenAt.toISOString() },
      ...meta,
    });
  }

  // ------------------------------------------------------------------- admin

  async adminAnniversaries(query: AdminAnniversaryQueryDto) {
    const monthKey = query.month ?? `${shanghaiParts().year}-${pad(shanghaiParts().month)}`;
    const { start, end } = monthRange(monthKey);
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const tierRange = query.tier
      ? TIERS.find((t) => t.code === query.tier)!
      : null;

    const where: Prisma.AnniversaryEventWhereInput = {
      date: { gte: start, lt: end },
      ...(tierRange
        ? {
            year: {
              gte: tierRange.minYears,
              ...(tierRange.maxYears === null ? {} : { lte: tierRange.maxYears }),
            },
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.anniversaryEvent.findMany({
        where,
        orderBy: [{ date: 'desc' }, { userId: 'asc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.anniversaryEvent.count({ where }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    const users = await this.prisma.user.findMany({
      where: { id: { in: page.map((e) => e.userId) } },
      select: { id: true, hireDate: true },
    });
    const hireDates = new Map(users.map((u) => [u.id, u.hireDate]));
    const summaries = await this.directory.usersByIds(page.map((e) => e.userId));

    const items = await Promise.all(
      page.map(async (event) => ({
        id: event.id,
        userId: event.userId,
        displayName: summaries.get(event.userId)?.name ?? '同事',
        department: summaries.get(event.userId)?.deptName ?? '',
        hireDate: hireDates.get(event.userId)?.toISOString().slice(0, 10) ?? null,
        years: event.year,
        date: event.date.toISOString().slice(0, 10),
        wishCount: await this.prisma.anniversaryWish.count({ where: { eventId: event.id, deletedAt: null } }),
        coffeeCount: await this.prisma.coffeeGift.count({ where: { eventId: event.id } }),
        status: event.status,
        popupSeen: event.popupSeenAt !== null,
      })),
    );

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async adminClaims(query: AdminClaimQueryDto) {
    const from = new Date(`${query.dateFrom}T00:00:00+08:00`);
    const to = new Date(`${query.dateTo}T00:00:00+08:00`);
    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || to < from) {
      throw new DomainError('VALIDATION_FAILED', '日期区间无效', undefined, 422);
    }
    if (to.getTime() - from.getTime() > 31 * 24 * 60 * 60 * 1000) {
      throw new DomainError('VALIDATION_FAILED', '日期区间不能超过 31 天', undefined, 422);
    }

    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where: Prisma.CareClaimWhereInput = {
      date: { gte: query.dateFrom, lte: query.dateTo },
      ...(query.packageId ? { packageId: query.packageId } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.careClaim.findMany({
        where,
        orderBy: [{ claimedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.careClaim.count({ where }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    const [summaries, packages] = await Promise.all([
      this.directory.usersByIds(page.map((c) => c.userId)),
      this.prisma.carePackage.findMany({ where: { id: { in: page.map((c) => c.packageId) } } }),
    ]);
    const packageNames = new Map(packages.map((p) => [p.id, p.name]));

    const items = page.map((claim) => ({
      id: claim.id,
      userId: claim.userId,
      displayName: summaries.get(claim.userId)?.name ?? '同事',
      packageId: claim.packageId,
      packageName: packageNames.get(claim.packageId) ?? claim.packageId,
      date: claim.date,
      claimedAt: claim.claimedAt.toISOString(),
      attendanceVerified: claim.attendanceRef !== null,
    }));

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async createPackage(dto: CreateCarePackageDto, user: JwtPayload, meta: RequestMeta) {
    this.assertAdmin(user);
    const window = dto.timeWindow;
    if (window.end <= window.start) {
      throw new DomainError('VALIDATION_FAILED', '时间窗结束必须晚于开始', undefined, 422);
    }
    const existing = await this.prisma.carePackage.findUnique({ where: { id: dto.id } });
    if (existing) {
      throw new DomainError('CARE_PACKAGE_DUPLICATE_ID', '关怀包 id 已存在', undefined, 409);
    }

    const created = await this.prisma.carePackage.create({
      data: {
        id: dto.id,
        name: dto.name,
        type: dto.type,
        value: dto.value ?? null,
        timeWindow: `${window.start}-${window.end}`,
        icon: dto.icon ?? null,
        description: dto.description ?? null,
        active: dto.active ?? true,
        sort: dto.sort ?? 0,
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'care.package.updated',
      targetType: 'care_package',
      targetId: created.id,
      after: this.packageView(created),
      ...meta,
    });

    return this.packageView(created);
  }

  async updatePackage(id: string, dto: UpdateCarePackageDto, user: JwtPayload, meta: RequestMeta) {
    this.assertAdmin(user);
    const pkg = await this.prisma.carePackage.findUnique({ where: { id } });
    if (!pkg) throw new DomainError('CARE_PACKAGE_NOT_FOUND', '关怀包不存在', undefined, 404);
    if (dto.type && dto.type !== pkg.type) {
      throw new DomainError('VALIDATION_FAILED', '关怀包类型创建后不可修改', undefined, 422);
    }

    const hasClaims = await this.prisma.careClaim.count({ where: { packageId: pkg.id } });
    if (hasClaims > 0 && (dto.value !== undefined || dto.timeWindow !== undefined)) {
      throw new DomainError('CARE_PACKAGE_IN_USE', '已有领取记录，面值与时间窗不可修改', undefined, 409);
    }

    const window = dto.timeWindow ?? parseWindow(pkg.timeWindow);
    if (dto.timeWindow && dto.timeWindow.end <= dto.timeWindow.start) {
      throw new DomainError('VALIDATION_FAILED', '时间窗结束必须晚于开始', undefined, 422);
    }

    const updated = await this.prisma.carePackage.update({
      where: { id: pkg.id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.value !== undefined ? { value: dto.value } : {}),
        ...(window ? { timeWindow: `${window.start}-${window.end}` } : {}),
        ...(dto.icon !== undefined ? { icon: dto.icon } : {}),
        ...(dto.description !== undefined ? { description: dto.description } : {}),
        ...(dto.active !== undefined ? { active: dto.active } : {}),
        ...(dto.sort !== undefined ? { sort: dto.sort } : {}),
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'care.package.updated',
      targetType: 'care_package',
      targetId: pkg.id,
      before: this.packageView(pkg),
      after: this.packageView(updated),
      ...meta,
    });

    return this.packageView(updated);
  }

  async getConfig() {
    return this.loadConfig();
  }

  async updateConfig(dto: UpdateCareConfigDto, user: JwtPayload, meta: RequestMeta) {
    this.assertAdmin(user);
    const before = await this.loadConfig();
    const merged: CareConfig = {
      anniversaryPopupEnabled: dto.anniversaryPopupEnabled ?? before.anniversaryPopupEnabled,
      wishWallReadOnly: dto.wishWallReadOnly ?? before.wishWallReadOnly,
      coffeeCapPerEvent: dto.coffeeCapPerEvent ?? before.coffeeCapPerEvent,
      overtimeCareEnabled: dto.overtimeCareEnabled ?? before.overtimeCareEnabled,
    };

    const row = await this.prisma.adminSetting.upsert({
      where: { key: CONFIG_KEY },
      create: { key: CONFIG_KEY, value: merged as never, updatedBy: user.sub },
      update: { value: merged as never, updatedBy: user.sub, version: { increment: 1 } },
    });

    await this.prisma.adminSettingVersion.create({
      data: { key: CONFIG_KEY, version: row.version, value: merged as never, createdBy: user.sub },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'care.config.updated',
      targetType: 'admin_setting',
      targetId: CONFIG_KEY,
      before,
      after: merged,
      ...meta,
    });

    return { ...merged, updatedAt: row.updatedAt.toISOString(), version: row.version };
  }

  // ----------------------------------------------------------------- helpers

  private async loadConfig(): Promise<CareConfig> {
    const row = await this.prisma.adminSetting.findUnique({ where: { key: CONFIG_KEY } });
    const raw = (row?.value ?? {}) as Record<string, unknown>;
    return {
      anniversaryPopupEnabled:
        typeof raw.anniversaryPopupEnabled === 'boolean'
          ? raw.anniversaryPopupEnabled
          : DEFAULT_CONFIG.anniversaryPopupEnabled,
      wishWallReadOnly:
        typeof raw.wishWallReadOnly === 'boolean' ? raw.wishWallReadOnly : DEFAULT_CONFIG.wishWallReadOnly,
      coffeeCapPerEvent:
        typeof raw.coffeeCapPerEvent === 'number' ? raw.coffeeCapPerEvent : DEFAULT_CONFIG.coffeeCapPerEvent,
      overtimeCareEnabled:
        typeof raw.overtimeCareEnabled === 'boolean'
          ? raw.overtimeCareEnabled
          : DEFAULT_CONFIG.overtimeCareEnabled,
    };
  }

  private async ensureTodayAnniversaryEvents(now: Date, todayRange: { start: Date; end: Date }) {
    try {
      const p = shanghaiParts(now);
      const users = await this.prisma.user.findMany({
        where: { status: 'active', deletedAt: null, hireDate: { not: null } },
        select: { id: true, hireDate: true },
      });
      const matched = users.filter((u) => {
        if (!u.hireDate) return false;
        const hire = shanghaiParts(u.hireDate);
        let month = hire.month;
        let day = hire.day;
        if (month === 2 && day === 29 && !isLeapYear(p.year)) day = 28;
        return month === p.month && day === p.day;
      });
      if (!matched.length) return;

      const existing = await this.prisma.anniversaryEvent.findMany({
        where: {
          userId: { in: matched.map((u) => u.id) },
          date: { gte: todayRange.start, lt: todayRange.end },
        },
        select: { userId: true },
      });
      const exists = new Set(existing.map((event) => event.userId));
      const todayDate = new Date(`${todayStr(now)}T00:00:00+08:00`);

      for (const user of matched) {
        if (exists.has(user.id) || !user.hireDate) continue;
        try {
          await this.prisma.anniversaryEvent.create({
            data: {
              userId: user.id,
              year: p.year - shanghaiParts(user.hireDate).year,
              date: todayDate,
              quote: quoteForUser(user.id),
              status: 'active',
            },
          });
        } catch {
          // 并发/唯一约束冲突或单条写入失败不阻断首屏，下一次读取会重试。
        }
      }
    } catch {
      // 惰性补建失败不阻断 overivew。
    }
  }

  private async buildHero(
    event: { id: string; userId: string; year: number; quote: string | null } | null,
    config: CareConfig,
    user: JwtPayload,
  ) {
    if (!event) return null;
    const [summary, targetUser, coffeeCount, sentByMe] = await Promise.all([
      this.directory.userSummary(event.userId),
      this.prisma.user.findUnique({ where: { id: event.userId }, select: { hireDate: true } }),
      this.prisma.coffeeGift.count({ where: { eventId: event.id } }),
      this.prisma.coffeeGift.findUnique({
        where: { eventId_fromUserId: { eventId: event.id, fromUserId: user.sub } },
      }),
    ]);
    const isSelf = event.userId === user.sub;
    return {
      eventId: event.id,
      userId: event.userId,
      displayName: summary?.name ?? '同事',
      avatarUrl: null,
      department: summary?.deptName ?? '',
      position: summary?.title ?? '',
      years: event.year,
      tier: tierOf(event.year),
      quote: event.quote ?? '',
      hireDate: targetUser?.hireDate ? targetUser.hireDate.toISOString().slice(0, 10) : null,
      hireYear: targetUser?.hireDate ? shanghaiParts(targetUser.hireDate).year : null,
      coffeeCount,
      coffeeRemaining: Math.max(0, config.coffeeCapPerEvent - coffeeCount),
      canSendCoffee: !isSelf && !sentByMe && coffeeCount < config.coffeeCapPerEvent,
      sentByMe: Boolean(sentByMe),
    };
  }

  private async buildNextAnniversary(now: Date, todayRange: { start: Date; end: Date }) {
    const users = await this.prisma.user.findMany({
      where: { status: 'active', deletedAt: null, hireDate: { not: null } },
      select: { id: true, name: true, hireDate: true },
    });
    const p = shanghaiParts(now);
    const todayMonthDay = (p.month - 1) * 100 + p.day;
    let best: { date: string; displayName: string; daysUntil: number } | null = null;

    for (const u of users) {
      if (!u.hireDate) continue;
      const hireParts = shanghaiParts(u.hireDate);
      const md = (hireParts.month - 1) * 100 + hireParts.day;
      if (md <= todayMonthDay) continue;
      const date = `${p.year}-${pad(hireParts.month)}-${pad(hireParts.day)}`;
      const target = new Date(`${date}T00:00:00+08:00`);
      const daysUntil = Math.round((target.getTime() - todayRange.start.getTime()) / 86_400_000);
      if (daysUntil <= 0) continue;
      if (!best || daysUntil < best.daysUntil) {
        best = { date, displayName: u.name, daysUntil };
      }
    }
    return best;
  }

  private async buildWall(tier: WallTier, skip: number, limit: number, now: Date) {
    const users = await this.prisma.user.findMany({
      where: { status: 'active', deletedAt: null, hireDate: { not: null } },
      select: { id: true, hireDate: true },
    });
    const people = users
      .filter((u): u is { id: string; hireDate: Date } => Boolean(u.hireDate))
      .map((u) => {
        const years = yearsSince(u.hireDate, now);
        return {
          userId: u.id,
          hireDate: u.hireDate,
          hireYear: shanghaiParts(u.hireDate).year,
          years,
          tier: tierOf(years),
        };
      })
      .sort((a, b) => {
        if (a.years !== b.years) return b.years - a.years;
        const hireDelta = a.hireDate.getTime() - b.hireDate.getTime();
        if (hireDelta !== 0) return hireDelta;
        return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
      });

    const countMap: Record<WallTier, number> = { all: people.length, '1': 0, '3': 0, '5': 0, '10': 0 };
    for (const person of people) {
      if (person.years <= 2) countMap['1'] += 1;
      else if (person.years <= 4) countMap['3'] += 1;
      else if (person.years <= 9) countMap['5'] += 1;
      else countMap['10'] += 1;
    }

    const range = tier === 'all' ? null : TIER_TAB[tier];
    const filtered = range
      ? people.filter(
          (person) =>
            person.years >= range[0] && (range[1] === null || person.years <= range[1]),
        )
      : people;
    const total = filtered.length;
    const page = filtered.slice(skip, skip + limit + 1);
    const hasMore = page.length > limit;
    const pagePeople = hasMore ? page.slice(0, limit) : page;
    const summaries = await this.directory.usersByIds(pagePeople.map((person) => person.userId));

    const items = pagePeople.map((person) => ({
      userId: person.userId,
      displayName: summaries.get(person.userId)?.name ?? '同事',
      avatarUrl: null,
      department: summaries.get(person.userId)?.deptName ?? '',
      hireYear: person.hireYear,
      years: person.years,
      tier: person.tier,
      eventId: null,
    }));

    return {
      active: tier,
      counts: countMap,
      items,
      nextCursor: hasMore ? encodeCursor({ skip: skip + limit }) : null,
      total,
    };
  }

  private async buildWishPage(
    eventId: string | null,
    user: JwtPayload,
    config: CareConfig,
    skip: number | undefined,
    limit: number | undefined,
  ) {
    const pageSkip = skip ?? 0;
    const pageLimit = limit ?? 20;
    if (!eventId) {
      return { items: [], nextCursor: null, total: 0, readOnly: config.wishWallReadOnly, canCreate: false };
    }

    const where = { eventId, deletedAt: null };
    const [rows, total] = await Promise.all([
      this.prisma.anniversaryWish.findMany({
        where,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        skip: pageSkip,
        take: pageLimit + 1,
      }),
      this.prisma.anniversaryWish.count({ where }),
    ]);

    const hasMore = rows.length > pageLimit;
    const page = hasMore ? rows.slice(0, pageLimit) : rows;
    const summaries = await this.directory.usersByIds(page.map((w) => w.userId));

    const items = page.map((wish) => ({
      id: wish.id,
      eventId: wish.eventId,
      author: {
        id: wish.userId,
        displayName: summaries.get(wish.userId)?.name ?? '同事',
        avatarUrl: null,
      },
      text: wish.text,
      createdAt: wish.createdAt.toISOString(),
      canDelete: wish.userId === user.sub || (this.can(user, 'care.manage') && this.isAdmin(user)),
    }));

    return {
      items,
      nextCursor: hasMore ? encodeCursor({ skip: pageSkip + pageLimit }) : null,
      total,
      readOnly: config.wishWallReadOnly,
      canCreate: !config.wishWallReadOnly && this.can(user, 'care.wish.create'),
    };
  }

  private async buildPackageBoard(today: string, now: Date, config: CareConfig, user: JwtPayload) {
    const p = shanghaiParts(now);
    const monthKey = `${p.year}-${pad(p.month)}`;
    const [y, m] = monthKey.split('-').map(Number);
    const nextMonthKey = m === 12 ? `${y + 1}-01` : `${y}-${pad(m + 1)}`;

    const [packages, claims, monthClaims, attendance] = await Promise.all([
      this.prisma.carePackage.findMany({
        where: { active: true },
        orderBy: [{ sort: 'asc' }, { id: 'asc' }],
      }),
      this.prisma.careClaim.findMany({ where: { userId: user.sub, date: today } }),
      this.prisma.careClaim.findMany({
        where: { date: { gte: `${monthKey}-01`, lt: `${nextMonthKey}-01` } },
      }),
      this.attendanceVerified(user.sub, today),
    ]);

    const claimByPackage = new Map(claims.map((c) => [c.packageId, c]));
    const packageTypeById = new Map(packages.map((pkg) => [pkg.id, pkg.type]));
    const monthStats = { month: p.month, dinner: 0, taxi: 0, nightSnack: 0 };
    for (const claim of monthClaims) {
      const type = packageTypeById.get(claim.packageId);
      if (type === 'dinner') monthStats.dinner += 1;
      else if (type === 'taxi') monthStats.taxi += 1;
      else if (type === 'night_snack') monthStats.nightSnack += 1;
    }

    const items = packages
      .filter((pkg) => pkg.active && (pkg.type === 'dinner' || pkg.type === 'taxi' || pkg.type === 'night_snack'))
      .map((pkg) => this.toPackageItem(pkg, claimByPackage.get(pkg.id) ?? null, today, now, config, attendance));

    return {
      date: today,
      attendanceAvailable: attendance,
      monthStats,
      items,
    };
  }

  private toPackageItem(
    pkg: {
      id: string;
      name: string;
      type: string;
      value: string | null;
      timeWindow: string | null;
      icon: string | null;
      description: string | null;
    },
    claim: { id: string; claimedAt: Date } | null,
    today: string,
    now: Date,
    config: CareConfig,
    attendance: boolean,
  ) {
    const window = parseWindow(pkg.timeWindow) ?? { start: '00:00', end: '23:59' };
    const availableAt = timeOnDay(today, window.start);
    const expiresAt = timeOnDay(today, window.end);

    let state: PackageState = 'available';
    let reasonCode: string | null = null;
    let reasonText: string | null = null;

    if (!config.overtimeCareEnabled) {
      state = 'unavailable';
      reasonCode = 'CARE_PACKAGE_DISABLED';
      reasonText = '加班关怀已关闭';
    } else if (claim) {
      state = 'claimed';
    } else if (now < availableAt) {
      state = 'locked';
      reasonCode = 'CARE_PACKAGE_WINDOW_CLOSED';
      reasonText = `${window.start} 后可领取`;
    } else if (now > expiresAt) {
      state = 'expired';
      reasonCode = 'CARE_PACKAGE_WINDOW_CLOSED';
      reasonText = '已过领取时间';
    } else if (!attendance) {
      state = 'unavailable';
      reasonCode = 'CARE_ATTENDANCE_REQUIRED';
      reasonText = '当日无有效加班打卡';
    }

    return {
      id: pkg.id,
      name: pkg.name,
      type: pkg.type,
      value: pkg.value ?? '',
      timeWindow: window,
      icon: pkg.icon ?? null,
      description: pkg.description ?? null,
      state,
      availableAt: availableAt.toISOString(),
      expiresAt: expiresAt.toISOString(),
      claimId: claim?.id ?? null,
      claimedAt: iso(claim?.claimedAt ?? null),
      reasonCode,
      reasonText,
    };
  }

  private async buildSidebar(monthKey: string, user: JwtPayload, now: Date) {
    const p = shanghaiParts(now);
    const [users, recentClaims] = await Promise.all([
      this.prisma.user.findMany({
        where: { status: 'active', deletedAt: null, hireDate: { not: null } },
        select: { id: true, hireDate: true },
      }),
      this.prisma.careClaim.findMany({
        where: { userId: user.sub },
        orderBy: { claimedAt: 'desc' },
        take: 5,
      }),
    ]);

    const monthUsers = users
      .filter((u): u is { id: string; hireDate: Date } => {
        if (!u.hireDate) return false;
        return shanghaiParts(u.hireDate).month === p.month;
      })
      .map((u) => {
        const hire = shanghaiParts(u.hireDate);
        const years = yearsSince(u.hireDate, now);
        return {
          userId: u.id,
          hireDate: u.hireDate,
          day: hire.day,
          hireYear: hire.year,
          years,
          tier: tierOf(years),
        };
      })
      .sort((a, b) => {
        if (a.day !== b.day) return a.day - b.day;
        if (a.hireDate.getTime() !== b.hireDate.getTime()) {
          return a.hireDate.getTime() - b.hireDate.getTime();
        }
        return a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0;
      })
      .slice(0, 10);

    const summaries = await this.directory.usersByIds([
      ...monthUsers.map((item) => item.userId),
      ...recentClaims.map((c) => c.userId),
    ]);
    const packages = await this.prisma.carePackage.findMany({
      where: { id: { in: recentClaims.map((c) => c.packageId) } },
    });
    const packageNames = new Map(packages.map((p) => [p.id, p.name]));

    return {
      month: Number(monthKey.slice(5)),
      monthAnniversaries: monthUsers.map((person) => ({
        userId: person.userId,
        displayName: summaries.get(person.userId)?.name ?? '同事',
        avatarUrl: null,
        department: summaries.get(person.userId)?.deptName ?? '',
        hireYear: person.hireYear,
        years: person.years,
        tier: person.tier,
        day: person.day,
        eventId: null,
      })),
      giftSamples: GIFT_SAMPLES.map((sample) => ({ ...sample, imageUrl: null })),
      recentClaims: recentClaims.map((claim) => ({
        id: claim.id,
        packageName: packageNames.get(claim.packageId) ?? claim.packageId,
        claimedAt: claim.claimedAt.toISOString(),
      })),
    };
  }

  private async requireVisibleEvent(id: string) {
    const event = await this.prisma.anniversaryEvent.findUnique({ where: { id } });
    if (!event || !VISIBLE_EVENT_STATUS.includes(event.status)) {
      throw new DomainError('CARE_ANNIVERSARY_NOT_FOUND', '年陈事件不存在或不可见', undefined, 404);
    }
    const { end } = shanghaiDayRange(todayStr());
    if (event.date >= end) {
      throw new DomainError('CARE_ANNIVERSARY_NOT_FOUND', '年陈事件不存在或不可见', undefined, 404);
    }
    return event;
  }

  /**
   * 考勤事实来源尚未接入（见 SCHEMA_GAPS）。默认视为可用；
   * 设置 CARE_REQUIRE_ATTENDANCE=true 后按“不可用”返回，避免误发。
   */
  private async attendanceVerified(_userId: string, _date: string): Promise<boolean> {
    return process.env.CARE_REQUIRE_ATTENDANCE !== 'true';
  }

  private async assertWishAllowed(eventId: string, userId: string, text: string): Promise<void> {
    const { start } = shanghaiDayRange(todayStr());
    const [mineToday, allToday, duplicate] = await Promise.all([
      this.prisma.anniversaryWish.count({
        where: { eventId, userId, createdAt: { gte: start }, deletedAt: null },
      }),
      this.prisma.anniversaryWish.count({
        where: { userId, createdAt: { gte: start }, deletedAt: null },
      }),
      this.prisma.anniversaryWish.findFirst({
        where: {
          eventId,
          userId,
          text,
          deletedAt: null,
          createdAt: { gte: new Date(Date.now() - 10_000) },
        },
      }),
    ]);
    if (duplicate) {
      throw new DomainError(
        'CARE_WISH_DUPLICATE',
        '请勿重复发送相同祝福',
        { wishId: duplicate.id },
        409,
      );
    }
    if (mineToday >= 3 || allToday >= 20) {
      throw new DomainError('CARE_WISH_LIMIT_EXCEEDED', '今日祝福次数已达上限', undefined, 429);
    }
  }

  private async toWish(
    wish: { id: string; eventId: string; userId: string; text: string; createdAt: Date },
    user: JwtPayload,
  ) {
    const author = await this.directory.userSummary(wish.userId);
    const canModerate = this.can(user, 'care.manage') && this.isAdmin(user);
    return {
      id: wish.id,
      eventId: wish.eventId,
      author: { id: wish.userId, displayName: author?.name ?? '同事', avatarUrl: null },
      text: wish.text,
      createdAt: wish.createdAt.toISOString(),
      canDelete: wish.userId === user.sub || canModerate,
    };
  }

  private packageView(pkg: {
    id: string;
    name: string;
    type: string;
    value: string | null;
    timeWindow: string | null;
    icon: string | null;
    description: string | null;
    active: boolean;
    sort: number;
  }) {
    return {
      id: pkg.id,
      name: pkg.name,
      type: pkg.type,
      value: pkg.value,
      timeWindow: parseWindow(pkg.timeWindow),
      icon: pkg.icon,
      description: pkg.description,
      active: pkg.active,
      sort: pkg.sort,
    };
  }

  private can(user: JwtPayload, permission: string): boolean {
    return user.permissions?.includes(permission as never) ?? false;
  }

  private isAdmin(user: JwtPayload): boolean {
    return user.role === 'admin';
  }

  private assertAdmin(user: JwtPayload): void {
    if (!this.isAdmin(user) || !this.can(user, 'care.manage')) {
      throw new DomainError('FORBIDDEN_ROLE', '需要关怀管理权限', undefined, 403);
    }
  }

  private async notify(userId: string, type: string, title: string, body: string, link: string) {
    try {
      await this.prisma.notification.create({
        data: { userId, type, title, body, link, dedupeKey: `${type}:${userId}:${link}` },
      });
    } catch {
      /* 通知失败不阻断主流程 */
    }
  }
}
