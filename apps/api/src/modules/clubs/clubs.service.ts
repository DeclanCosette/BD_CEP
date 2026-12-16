import { Injectable } from '@nestjs/common';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import {
  ActivityListQueryDto,
  ClubListQueryDto,
  CreateActivityDto,
  CreateClubDto,
  UpdateActivityDto,
  UpdateClubDto,
} from './dto';

interface SkipCursor {
  [key: string]: unknown;
  skip: number;
}

interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

@Injectable()
export class ClubsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ------------------------------------------------------------------ 社团

  async list(query: ClubListQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit, 20, 100);
    const cursor = decodeCursor<SkipCursor>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where: Record<string, unknown> = {};
    if (query.q) where.name = { contains: query.q, mode: 'insensitive' };

    if (query.joined === 'mine') {
      const memberships = await this.prisma.clubMember.findMany({
        where: { userId: user.sub },
        select: { clubId: true },
      });
      where.id = { in: memberships.map((m) => m.clubId) };
    }

    const [rows, total] = await Promise.all([
      this.prisma.club.findMany({
        where: where as never,
        orderBy: [{ memberCount: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.club.count({ where: where as never }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    const [owners, memberships, activityCounts, nextActivity] = await Promise.all([
      this.directory.usersByIds(page.map((club) => club.ownerId)),
      this.prisma.clubMember.findMany({
        where: { userId: user.sub, clubId: { in: page.map((club) => club.id) } },
      }),
      this.prisma.activity.groupBy({
        by: ['clubId'],
        where: { clubId: { in: page.map((club) => club.id) }, deletedAt: null },
        _count: { _all: true },
      }),
      this.prisma.activity.findMany({
        where: {
          clubId: { in: page.map((club) => club.id) },
          status: 'published',
          deletedAt: null,
          startAt: { gte: new Date() },
        },
        orderBy: { startAt: 'asc' },
        select: { clubId: true, startAt: true },
      }),
    ]);
    const joinedSet = new Set(memberships.map((m) => m.clubId));
    const countMap = new Map(activityCounts.map((row) => [row.clubId, row._count._all]));
    const nextMap = new Map<string, Date>();
    for (const activity of nextActivity) {
      if (!nextMap.has(activity.clubId)) nextMap.set(activity.clubId, activity.startAt);
    }

    const items = page.map((club) => ({
      id: club.id,
      name: club.name,
      icon: club.icon ?? '',
      description: club.description ?? '',
      memberCount: club.memberCount,
      activityCount: countMap.get(club.id) ?? 0,
      viewerJoined: joinedSet.has(club.id),
      owner: {
        id: club.ownerId,
        displayName: owners.get(club.ownerId)?.name ?? '同事',
      },
      nextActivityAt: nextMap.get(club.id)?.toISOString() ?? null,
      createdAt: club.createdAt.toISOString(),
      category: null,
    }));

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async detail(id: string, user: JwtPayload) {
    const club = await this.prisma.club.findUnique({ where: { id } });
    if (!club) throw new DomainError('CLUB_NOT_FOUND', '社团不存在', undefined, 404);

    const [owner, membership, memberRows, activities, upcoming] = await Promise.all([
      this.directory.userSummary(club.ownerId),
      this.prisma.clubMember.findUnique({ where: { clubId_userId: { clubId: id, userId: user.sub } } }),
      this.prisma.clubMember.findMany({
        where: { clubId: id },
        orderBy: { createdAt: 'asc' },
        take: 12,
      }),
      this.prisma.activity.count({ where: { clubId: id, deletedAt: null } }),
      this.prisma.activity.findMany({
        where: { clubId: id, status: 'published', deletedAt: null, startAt: { gte: new Date() } },
        orderBy: { startAt: 'asc' },
        take: 3,
      }),
    ]);

    const memberUsers = await this.directory.usersByIds(memberRows.map((m) => m.userId));
    const isOwner = club.ownerId === user.sub;
    const canManage = isOwner || user.role === 'admin';
    const viewerJoined = Boolean(membership);

    const activityItems = await this.toActivitySummaries(upcoming, user);

    return {
      id: club.id,
      name: club.name,
      icon: club.icon ?? '',
      description: club.description ?? '',
      memberCount: club.memberCount,
      activityCount: activities,
      viewerJoined,
      owner: { id: club.ownerId, displayName: owner?.name ?? '同事' },
      nextActivityAt: upcoming[0]?.startAt.toISOString() ?? null,
      createdAt: club.createdAt.toISOString(),
      category: null,
      members: memberRows.map((m) => ({
        id: m.userId,
        displayName: memberUsers.get(m.userId)?.name ?? '同事',
        avatarUrl: null,
      })),
      viewerRole: isOwner ? 'owner' : viewerJoined ? 'member' : null,
      canJoin: !viewerJoined,
      canManage,
      stats: { memberCount: club.memberCount, activityCount: activities, upcomingCount: upcoming.length },
      upcomingActivities: activityItems,
      serverTime: new Date().toISOString(),
    };
  }

  async createClub(dto: CreateClubDto, user: JwtPayload, meta: RequestMeta) {
    const ownerId = dto.ownerId ?? user.sub;
    if (dto.ownerId) {
      const owner = await this.directory.userSummary(dto.ownerId);
      if (!owner) throw new DomainError('VALIDATION_FAILED', '负责人不存在', { field: 'ownerId' }, 422);
    }

    const club = await this.prisma.$transaction(async (tx) => {
      const created = await tx.club.create({
        data: {
          name: dto.name,
          icon: dto.icon ?? null,
          description: dto.description ?? null,
          ownerId,
          memberCount: 1,
        },
      });
      await tx.clubMember.create({
        data: { clubId: created.id, userId: ownerId, role: 'owner' },
      });
      return created;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'club.created',
      targetType: 'club',
      targetId: club.id,
      after: { name: club.name, ownerId },
      ...meta,
    });
    await this.outbox.publish('club.created', { clubId: club.id, ownerId }, user.sub);

    return this.detail(club.id, user);
  }

  async updateClub(id: string, dto: UpdateClubDto, user: JwtPayload, meta: RequestMeta) {
    const club = await this.prisma.club.findUnique({ where: { id } });
    if (!club) throw new DomainError('CLUB_NOT_FOUND', '社团不存在', undefined, 404);
    if (club.ownerId !== user.sub && user.role !== 'admin') {
      throw new DomainError('FORBIDDEN_ROLE', '只有社团负责人可以修改', undefined, 403);
    }

    const updated = await this.prisma.club.update({
      where: { id },
      data: {
        name: dto.name ?? undefined,
        icon: dto.icon ?? undefined,
        description: dto.description ?? undefined,
      },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'club.updated',
      targetType: 'club',
      targetId: id,
      before: { name: club.name, description: club.description },
      after: { name: updated.name, description: updated.description },
      ...meta,
    });
    return this.detail(id, user);
  }

  async join(id: string, user: JwtPayload, meta: RequestMeta) {
    const club = await this.prisma.club.findUnique({ where: { id } });
    if (!club) throw new DomainError('CLUB_NOT_FOUND', '社团不存在', undefined, 404);

    const existing = await this.prisma.clubMember.findUnique({
      where: { clubId_userId: { clubId: id, userId: user.sub } },
    });
    if (existing) {
      return {
        clubId: id,
        userId: user.sub,
        role: existing.role,
        memberCount: club.memberCount,
        joinedAt: existing.createdAt.toISOString(),
        idempotentReplay: true,
      };
    }

    const [member, updated] = await this.prisma.$transaction([
      this.prisma.clubMember.create({ data: { clubId: id, userId: user.sub, role: 'member' } }),
      this.prisma.club.update({ where: { id }, data: { memberCount: { increment: 1 } } }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'club.joined',
      targetType: 'club',
      targetId: id,
      after: { userId: user.sub },
      ...meta,
    });

    return {
      clubId: id,
      userId: user.sub,
      role: member.role,
      memberCount: updated.memberCount,
      joinedAt: member.createdAt.toISOString(),
      idempotentReplay: false,
    };
  }

  async leave(id: string, userId: string, user: JwtPayload, meta: RequestMeta) {
    const club = await this.prisma.club.findUnique({ where: { id } });
    if (!club) throw new DomainError('CLUB_NOT_FOUND', '社团不存在', undefined, 404);
    if (userId !== user.sub && user.role !== 'admin') {
      throw new DomainError('FORBIDDEN_ROLE', '只能退出本人加入的社团', undefined, 403);
    }
    if (userId === club.ownerId) {
      throw new DomainError('CLUB_OWNER_CANNOT_LEAVE', '负责人不能退出自己创建的社团', undefined, 409);
    }

    const existing = await this.prisma.clubMember.findUnique({
      where: { clubId_userId: { clubId: id, userId } },
    });
    if (!existing) {
      return { clubId: id, userId, removed: false, memberCount: club.memberCount };
    }

    const [, updated] = await this.prisma.$transaction([
      this.prisma.clubMember.delete({ where: { clubId_userId: { clubId: id, userId } } }),
      this.prisma.club.update({
        where: { id },
        data: { memberCount: { decrement: 1 } },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'club.left',
      targetType: 'club',
      targetId: id,
      before: { userId },
      ...meta,
    });

    return { clubId: id, userId, removed: true, memberCount: Math.max(0, updated.memberCount) };
  }

  // ------------------------------------------------------------------ 活动

  async listActivities(clubId: string, query: ActivityListQueryDto, user: JwtPayload) {
    const club = await this.prisma.club.findUnique({ where: { id: clubId } });
    if (!club) throw new DomainError('CLUB_NOT_FOUND', '社团不存在', undefined, 404);

    const limit = parseLimit(query.limit, 20, 100);
    const cursor = decodeCursor<SkipCursor>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const now = new Date();
    const isClubManager = club.ownerId === user.sub || user.role === 'admin';
    // 草稿只对发起人、本社团主理人和管理员可见；普通员工不能借列表接口读取他人草稿。
    const includeArchived = Boolean(query.includeArchived && isClubManager);

    const where: Record<string, unknown> = { clubId, deletedAt: null };
    if (!includeArchived) where.archivedAt = null;
    if (query.q) where.title = { contains: query.q, mode: 'insensitive' };

    switch (query.status ?? 'upcoming') {
      case 'upcoming':
        where.status = 'published';
        where.startAt = { gte: now };
        break;
      case 'past':
        where.status = { in: ['published', 'ended'] };
        where.startAt = { lt: now };
        break;
      case 'draft':
        where.status = 'draft';
        if (!isClubManager) where.createdBy = user.sub;
        break;
      default:
        if (!isClubManager) {
          where.OR = [{ status: { not: 'draft' } }, { createdBy: user.sub }];
        }
        break;
    }

    const [rows, total] = await Promise.all([
      this.prisma.activity.findMany({
        where: where as never,
        orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.activity.count({ where: where as never }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const items = await this.toActivitySummaries(page, user);
    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async getActivity(clubId: string, activityId: string, user: JwtPayload) {
    const activity = await this.prisma.activity.findFirst({
      where: { id: activityId, clubId, deletedAt: null },
    });
    if (!activity) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);

    const [signup, signups, creator, club] = await Promise.all([
      this.prisma.activitySignup.findUnique({
        where: { activityId_userId: { activityId, userId: user.sub } },
      }),
      this.prisma.activitySignup.findMany({
        where: { activityId, status: 'joined' },
        orderBy: { signupAt: 'asc' },
        take: 12,
      }),
      this.directory.userSummary(activity.createdBy),
      this.prisma.club.findUnique({ where: { id: clubId } }),
    ]);
    const users = await this.directory.usersByIds(signups.map((s) => s.userId));
    const joinedTotal = await this.prisma.activitySignup.count({
      where: { activityId, status: 'joined' },
    });
    const isOwner = club?.ownerId === user.sub;
    const isCreator = activity.createdBy === user.sub;
    const canManage = isCreator || isOwner || user.role === 'admin';
    if (activity.status === 'draft' && !canManage) {
      throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);
    }
    const canEdit =
      canManage &&
      !activity.archivedAt &&
      (activity.status === 'draft' || activity.status === 'published') &&
      activity.startAt.getTime() > Date.now();
    const summary = (await this.toActivitySummaries([activity], user))[0];

    return {
      ...summary,
      description: activity.description ?? '',
      createdBy: {
        id: activity.createdBy,
        displayName: creator?.name ?? '同事',
      },
      rosterPreview: {
        items: signups.map((s) => ({
          userId: s.userId,
          displayName: users.get(s.userId)?.name ?? '同事',
          avatarUrl: null,
        })),
        total: joinedTotal,
      },
      viewer: {
        signupId: signup?.id ?? null,
        status: (signup?.status as 'joined' | 'waitlist' | 'cancelled' | undefined) ?? null,
        waitlistPosition: null,
        canCancel: Boolean(signup && signup.status !== 'cancelled'),
        cancelDisabledReason: null,
        checkinToken: null,
      },
      manager: canManage
        ? {
            canEdit,
            canCancel: canEdit,
            canArchive: (isOwner || user.role === 'admin') && activity.startAt < new Date(),
            canViewRoster: isOwner || user.role === 'admin',
            canExport: false,
            canCheckin: false,
            checkedInCount: 0,
          }
        : null,
      version: activity.version,
      cancelledReason: activity.cancelledReason,
      createdAt: activity.createdAt.toISOString(),
      updatedAt: activity.updatedAt.toISOString(),
    };
  }

  async createActivity(clubId: string, dto: CreateActivityDto, user: JwtPayload, meta: RequestMeta) {
    const club = await this.prisma.club.findUnique({ where: { id: clubId } });
    if (!club) throw new DomainError('CLUB_NOT_FOUND', '社团不存在', undefined, 404);
    if (dto.clubId && dto.clubId !== clubId) {
      throw new DomainError('VALIDATION_FAILED', '路径社团与请求社团不一致', { field: 'clubId' }, 422);
    }
    const startAt = new Date(dto.startAt);
    if (Number.isNaN(startAt.getTime())) {
      throw new DomainError('VALIDATION_FAILED', '开始时间格式无效', { field: 'startAt' }, 422);
    }
    if (startAt.getTime() < Date.now()) {
      throw new DomainError('VALIDATION_FAILED', '开始时间必须晚于当前时间', { field: 'startAt' }, 422);
    }
    if (dto.endAt && new Date(dto.endAt) <= startAt) {
      throw new DomainError('VALIDATION_FAILED', '结束时间必须晚于开始时间', { field: 'endAt' }, 422);
    }

    const publish = dto.publish === true;
    const activity = await this.prisma.activity.create({
      data: {
        clubId,
        title: dto.title,
        description: dto.description ?? null,
        startAt,
        endAt: dto.endAt ? new Date(dto.endAt) : null,
        place: dto.place,
        quota: dto.quota,
        status: publish ? 'published' : 'draft',
        createdBy: user.sub,
        publishedAt: publish ? new Date() : null,
        rsvpDeadlineAt: dto.rsvpDeadlineAt ? new Date(dto.rsvpDeadlineAt) : null,
        waitlistEnabled: dto.waitlistEnabled ?? true,
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'activity.created',
      targetType: 'activity',
      targetId: activity.id,
      after: { clubId, title: activity.title, status: activity.status },
      ...meta,
    });
    await this.outbox.publish('activity.created', { activityId: activity.id, clubId }, user.sub);

    return this.getActivity(clubId, activity.id, user);
  }

  async updateActivity(
    clubId: string,
    activityId: string,
    dto: UpdateActivityDto,
    user: JwtPayload,
    ifMatch: string | undefined,
    meta: RequestMeta,
  ) {
    const activity = await this.prisma.activity.findFirst({
      where: { id: activityId, clubId, deletedAt: null },
    });
    if (!activity) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);
    const club = await this.prisma.club.findUnique({ where: { id: clubId } });
    if (
      activity.createdBy !== user.sub &&
      club?.ownerId !== user.sub &&
      user.role !== 'admin'
    ) {
      throw new DomainError(
        'FORBIDDEN_ROLE',
        '只有活动发起人或社团负责人可以修改活动',
        undefined,
        403,
      );
    }
    if (
      activity.archivedAt ||
      (activity.status !== 'draft' && activity.status !== 'published') ||
      activity.startAt.getTime() <= Date.now()
    ) {
      throw new DomainError('ACTIVITY_INVALID_STATE', '活动已开始或已结束，无法修改', undefined, 409);
    }
    const nextStartAt = dto.startAt ? new Date(dto.startAt) : activity.startAt;
    if (Number.isNaN(nextStartAt.getTime())) {
      throw new DomainError('VALIDATION_FAILED', '开始时间格式无效', { field: 'startAt' }, 422);
    }
    if (dto.startAt && nextStartAt.getTime() <= Date.now()) {
      throw new DomainError('VALIDATION_FAILED', '开始时间必须晚于当前时间', { field: 'startAt' }, 422);
    }
    const nextEndAt =
      dto.endAt === undefined ? activity.endAt : dto.endAt ? new Date(dto.endAt) : null;
    if (nextEndAt && nextEndAt.getTime() <= nextStartAt.getTime()) {
      throw new DomainError('VALIDATION_FAILED', '结束时间必须晚于开始时间', { field: 'endAt' }, 422);
    }
    if (ifMatch) {
      const match = /v(\d+)/.exec(ifMatch);
      if (match && Number(match[1]) !== activity.version) {
        throw new DomainError('CONFLICT_VERSION', '活动已被他人修改，请刷新后重试', undefined, 409);
      }
    }
    if (dto.status === 'published' && activity.status !== 'draft') {
      throw new DomainError('ACTIVITY_INVALID_STATE', '只有草稿可以发布', undefined, 409);
    }
    if (dto.quota !== undefined && dto.quota < activity.joinedCount) {
      throw new DomainError(
        'ACTIVITY_QUOTA_BELOW_JOINED',
        '名额不能低于已报名人数',
        { joinedCount: activity.joinedCount },
        422,
      );
    }

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      // 行锁串行化名额调整与递补，避免与并发报名互相覆盖计数。
      await tx.$queryRaw`SELECT id FROM activities WHERE id = ${activityId} FOR UPDATE`;
      const current = await tx.activity.findUnique({ where: { id: activityId } });
      if (!current) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);

      const quota = dto.quota ?? current.quota;
      let joinedCount = current.joinedCount;
      let waitlistCount = current.waitlistCount;
      const promoted: Array<{ userId: string; promotionSeq: number }> = [];

      if (quota > current.quota) {
        const slots = Math.min(quota - current.joinedCount, current.waitlistCount);
        if (slots > 0) {
          const waiters = await tx.activitySignup.findMany({
            where: { activityId, status: 'waitlist' },
            orderBy: [{ signupAt: 'asc' }, { id: 'asc' }],
            take: slots,
          });
          for (const waiter of waiters) {
            const row = await tx.activitySignup.update({
              where: { id: waiter.id },
              data: { status: 'joined', promotedAt: now, promotionCount: { increment: 1 } },
            });
            promoted.push({ userId: waiter.userId, promotionSeq: row.promotionCount });
          }
          joinedCount += slots;
          waitlistCount -= slots;
        }
      }

      const updated = await tx.activity.update({
        where: { id: activityId },
        data: {
          title: dto.title ?? undefined,
          description: dto.description ?? undefined,
          startAt: dto.startAt ? nextStartAt : undefined,
          endAt: dto.endAt === undefined ? undefined : nextEndAt,
          place: dto.place ?? undefined,
          quota,
          joinedCount,
          waitlistCount,
          waitlistEnabled: dto.waitlistEnabled ?? undefined,
          rsvpDeadlineAt:
            dto.rsvpDeadlineAt === undefined
              ? undefined
              : dto.rsvpDeadlineAt
                ? new Date(dto.rsvpDeadlineAt)
                : null,
          status: dto.status === 'published' ? 'published' : undefined,
          publishedAt: dto.status === 'published' ? now : undefined,
          rsvpClosedAt: dto.rsvpClosed ? now : undefined,
          updatedBy: user.sub,
          version: { increment: 1 },
        },
      });
      return { updated, promoted };
    });
    const updated = result.updated;

    await this.audit.record({
      actorId: user.sub,
      action: dto.status === 'published' ? 'club.activity.published' : 'activity.updated',
      targetType: 'activity',
      targetId: activityId,
      before: { title: activity.title, status: activity.status, quota: activity.quota },
      after: { title: updated.title, status: updated.status, quota: updated.quota },
      ...meta,
    });

    for (const entry of result.promoted) {
      await this.outbox.publish(
        'activity.joined',
        {
          activityId,
          clubId,
          userId: entry.userId,
          status: 'joined',
          promoted: true,
          promotionSeq: entry.promotionSeq,
        },
        user.sub,
      );
    }

    return this.getActivity(clubId, activityId, user);
  }

  async rsvp(clubId: string, activityId: string, user: JwtPayload, meta: RequestMeta) {
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      // 行锁串行化同一活动的并发报名，避免超卖。
      await tx.$queryRaw`SELECT id FROM activities WHERE id = ${activityId} FOR UPDATE`;
      const activity = await tx.activity.findFirst({
        where: { id: activityId, clubId, deletedAt: null },
      });
      if (!activity) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);
      if (activity.archivedAt) {
        throw new DomainError('ACTIVITY_ARCHIVED', '活动已归档', undefined, 409);
      }
      if (activity.status !== 'published' && activity.status !== 'ongoing') {
        throw new DomainError('ACTIVITY_NOT_OPEN', '活动尚未开放报名', undefined, 409);
      }
      if (activity.rsvpClosedAt) {
        throw new DomainError('ACTIVITY_RSVP_CLOSED', '报名已关闭', undefined, 409);
      }
      if (activity.startAt.getTime() <= now.getTime()) {
        throw new DomainError('ACTIVITY_ALREADY_STARTED', '活动已开始，无法报名', undefined, 409);
      }
      const effectiveDeadline = this.effectiveRsvpDeadline(activity);
      if (effectiveDeadline.getTime() < now.getTime()) {
        throw new DomainError('ACTIVITY_RSVP_CLOSED', '已过报名截止时间', undefined, 409);
      }

      const existing = await tx.activitySignup.findUnique({
        where: { activityId_userId: { activityId, userId: user.sub } },
      });
      if (existing && existing.status !== 'cancelled') {
        return {
          signup: existing,
          activity,
          joinedCount: activity.joinedCount,
          waitlistCount: activity.waitlistCount,
          replay: true,
        };
      }

      const full = activity.joinedCount >= activity.quota;
      if (full && !activity.waitlistEnabled) {
        throw new DomainError('ACTIVITY_FULL', '名额已满', undefined, 409);
      }
      const status = full ? 'waitlist' : 'joined';

      const signup = existing
        ? await tx.activitySignup.update({
            where: { id: existing.id },
            data: {
              status,
              signupAt: now,
              cancelledAt: null,
              cancelledReason: null,
              promotedAt: null,
              promotionCount: 0,
            },
          })
        : await tx.activitySignup.create({
            data: { activityId, userId: user.sub, status, source: 'web' },
          });
      const updated = await tx.activity.update({
        where: { id: activityId },
        data: full
          ? { waitlistCount: { increment: 1 } }
          : { joinedCount: { increment: 1 } },
      });
      return {
        signup,
        activity,
        joinedCount: updated.joinedCount,
        waitlistCount: updated.waitlistCount,
        replay: false,
      };
    });

    const status = result.signup.status as 'joined' | 'waitlist';
    const waitlistPosition =
      status === 'waitlist'
        ? await this.waitlistPosition(activityId, result.signup)
        : null;

    if (!result.replay) {
      await this.audit.record({
        actorId: user.sub,
        action: 'activity.rsvp',
        targetType: 'activity',
        targetId: activityId,
        after: { userId: user.sub, status, waitlistPosition },
        ...meta,
      });
      await this.outbox.publish(
        'activity.joined',
        {
          activityId,
          clubId,
          userId: user.sub,
          status,
          signupId: result.signup.id,
          signupCreatedAt: result.signup.createdAt.toISOString(),
        },
        user.sub,
      );
    }

    return {
      signupId: result.signup.id,
      activityId,
      status,
      waitlistPosition,
      joinedCount: result.joinedCount,
      waitlistCount: result.waitlistCount,
      quota: result.activity.quota,
      rsvpDeadlineAt: this.effectiveRsvpDeadline(result.activity).toISOString(),
      signupAt: result.signup.signupAt.toISOString(),
      createdAt: result.signup.createdAt.toISOString(),
      idempotentReplay: result.replay,
    };
  }

  async cancelRsvp(clubId: string, activityId: string, user: JwtPayload, meta: RequestMeta) {
    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM activities WHERE id = ${activityId} FOR UPDATE`;
      const activity = await tx.activity.findFirst({
        where: { id: activityId, clubId, deletedAt: null },
      });
      if (!activity) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);

      const signup = await tx.activitySignup.findUnique({
        where: { activityId_userId: { activityId, userId: user.sub } },
      });
      if (!signup || signup.status === 'cancelled') {
        return {
          signup,
          activity,
          alreadyCancelled: true,
          promotedUserId: null,
          joinedCount: activity.joinedCount,
          waitlistCount: activity.waitlistCount,
        };
      }

      // 候补转正后 2 小时内、活动开始前仍可取消（见 5.12 的转正窗口）。
      const baseDeadline =
        activity.rsvpDeadlineAt ?? new Date(activity.startAt.getTime() - 24 * 60 * 60 * 1000);
      const promotedWindow = signup.promotedAt
        ? new Date(signup.promotedAt.getTime() + 2 * 60 * 60 * 1000)
        : null;
      const deadline = new Date(
        Math.min(
          Math.max(baseDeadline.getTime(), promotedWindow?.getTime() ?? 0),
          activity.startAt.getTime(),
        ),
      );
      if (now > deadline) {
        throw new DomainError('ACTIVITY_CANCEL_DEADLINE_PASSED', '已超过取消截止时间', undefined, 409);
      }
      const withinPromotionWindow = Boolean(
        signup.promotedAt && now.getTime() <= signup.promotedAt.getTime() + 2 * 60 * 60 * 1000,
      );

      const wasJoined = signup.status === 'joined';
      await tx.activitySignup.update({
        where: { id: signup.id },
        data: {
          status: 'cancelled',
          cancelledAt: now,
          cancelledReason: withinPromotionWindow ? 'promoted_declined' : 'self_cancelled',
        },
      });

      let joinedCount = activity.joinedCount;
      let waitlistCount = activity.waitlistCount;
      let promotedUserId: string | null = null;

      if (wasJoined) {
        joinedCount = Math.max(0, joinedCount - 1);
        // 转正窗口内取消不递补，只释放名额。
        if (!withinPromotionWindow) {
          const waiter = await tx.activitySignup.findFirst({
            where: { activityId, status: 'waitlist' },
            orderBy: [{ signupAt: 'asc' }, { id: 'asc' }],
          });
          if (waiter) {
            const promoted = await tx.activitySignup.update({
              where: { id: waiter.id },
              data: { status: 'joined', promotedAt: now, promotionCount: { increment: 1 } },
            });
            promotedUserId = waiter.userId;
            joinedCount += 1;
            waitlistCount = Math.max(0, waitlistCount - 1);
            await this.outbox.publish(
              'activity.joined',
              {
                activityId,
                clubId,
                userId: waiter.userId,
                status: 'joined',
                promoted: true,
                promotionSeq: promoted.promotionCount,
                signupId: promoted.id,
              },
              user.sub,
            );
          }
        }
      } else {
        waitlistCount = Math.max(0, waitlistCount - 1);
      }

      const updated = await tx.activity.update({
        where: { id: activityId },
        data: { joinedCount, waitlistCount },
      });

      return {
        signup,
        activity,
        alreadyCancelled: false,
        promotedUserId,
        joinedCount: updated.joinedCount,
        waitlistCount: updated.waitlistCount,
      };
    });

    if (!result.alreadyCancelled) {
      await this.audit.record({
        actorId: user.sub,
        action: 'activity.rsvp.cancelled',
        targetType: 'activity',
        targetId: activityId,
        before: { userId: user.sub, status: result.signup?.status },
        after: { promotedUserId: result.promotedUserId },
        ...meta,
      });
    }

    return {
      activityId,
      signupId: result.signup?.id ?? '',
      status: 'cancelled' as const,
      joinedCount: result.joinedCount,
      waitlistCount: result.waitlistCount,
      promoted: result.promotedUserId !== null,
      alreadyCancelled: result.alreadyCancelled,
    };
  }

  async cancelActivity(
    clubId: string,
    activityId: string,
    reason: string,
    user: JwtPayload,
    meta: RequestMeta,
  ) {
    const activity = await this.prisma.activity.findFirst({
      where: { id: activityId, clubId, deletedAt: null },
    });
    if (!activity) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);
    const club = await this.prisma.club.findUnique({ where: { id: clubId } });
    if (
      activity.createdBy !== user.sub &&
      club?.ownerId !== user.sub &&
      user.role !== 'admin'
    ) {
      throw new DomainError(
        'FORBIDDEN_ROLE',
        '只有活动发起人或社团负责人可以取消活动',
        undefined,
        403,
      );
    }
    if (activity.status === 'cancelled') {
      return {
        id: activity.id,
        status: 'cancelled',
        cancelledAt: activity.cancelledAt?.toISOString() ?? null,
        cancelledReason: activity.cancelledReason,
        affectedSignups: 0,
        alreadyCancelled: true,
        version: activity.version,
      };
    }
    if (
      activity.archivedAt ||
      (activity.status !== 'draft' && activity.status !== 'published') ||
      activity.startAt.getTime() <= Date.now()
    ) {
      throw new DomainError('ACTIVITY_INVALID_STATE', '仅未开始的活动可取消', undefined, 409);
    }

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const signups = await tx.activitySignup.findMany({
        where: { activityId, status: { in: ['joined', 'waitlist'] } },
        select: { userId: true },
      });
      await tx.activitySignup.updateMany({
        where: { activityId, status: { in: ['joined', 'waitlist'] } },
        data: { status: 'cancelled', cancelledAt: now, cancelledReason: reason },
      });
      const updated = await tx.activity.update({
        where: { id: activityId },
        data: {
          status: 'cancelled',
          cancelledAt: now,
          cancelledBy: user.sub,
          cancelledReason: reason,
          joinedCount: 0,
          waitlistCount: 0,
          updatedBy: user.sub,
          version: { increment: 1 },
        },
      });
      return { updated, signups };
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'club.activity.cancelled',
      targetType: 'activity',
      targetId: activityId,
      before: { status: activity.status },
      after: { status: 'cancelled', reason, affectedSignups: result.signups.length },
      ...meta,
    });
    for (const signup of result.signups) {
      await this.outbox.publish(
        'activity.cancelled',
        { activityId, clubId, userId: signup.userId, reason },
        user.sub,
      );
    }

    return {
      id: result.updated.id,
      status: result.updated.status,
      cancelledAt: result.updated.cancelledAt?.toISOString() ?? null,
      cancelledReason: result.updated.cancelledReason,
      affectedSignups: result.signups.length,
      alreadyCancelled: false,
      version: result.updated.version,
    };
  }

  async archiveActivity(clubId: string, activityId: string, user: JwtPayload, meta: RequestMeta) {
    const activity = await this.prisma.activity.findFirst({
      where: { id: activityId, clubId, deletedAt: null },
    });
    if (!activity) throw new DomainError('ACTIVITY_NOT_FOUND', '活动不存在', undefined, 404);
    const club = await this.prisma.club.findUnique({ where: { id: clubId } });
    if (club?.ownerId !== user.sub && user.role !== 'admin') {
      throw new DomainError('CLUB_NOT_HOST', '只有社团负责人可以归档活动', undefined, 403);
    }
    if (activity.archivedAt) {
      return {
        id: activity.id,
        status: activity.status,
        archivedAt: activity.archivedAt.toISOString(),
        alreadyArchived: true,
      };
    }
    if (activity.status !== 'ended' && activity.status !== 'cancelled') {
      throw new DomainError('ACTIVITY_INVALID_STATE', '仅已结束或已取消的活动可归档', undefined, 409);
    }

    const updated = await this.prisma.activity.update({
      where: { id: activityId },
      data: { archivedAt: new Date(), updatedBy: user.sub, version: { increment: 1 } },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'club.activity.archived',
      targetType: 'activity',
      targetId: activityId,
      after: { status: updated.status, archivedAt: updated.archivedAt?.toISOString() ?? null },
      ...meta,
    });
    return {
      id: updated.id,
      status: updated.status,
      archivedAt: updated.archivedAt?.toISOString() ?? null,
      alreadyArchived: false,
    };
  }

  async upcoming(limitRaw: unknown, user: JwtPayload) {
    const limit = parseLimit(limitRaw, 3, 10);
    const rows = await this.prisma.activity.findMany({
      where: {
        deletedAt: null,
        archivedAt: null,
        status: { in: ['published', 'ongoing'] },
        startAt: { gte: new Date() },
      },
      orderBy: [{ startAt: 'asc' }, { id: 'asc' }],
      take: limit,
    });
    const clubIds = [...new Set(rows.map((row) => row.clubId))];
    const clubs = clubIds.length
      ? await this.prisma.club.findMany({
          where: { id: { in: clubIds } },
          select: { id: true, name: true },
        })
      : [];
    const clubNames = new Map(clubs.map((club) => [club.id, club.name]));
    const signups = await this.prisma.activitySignup.findMany({
      where: { activityId: { in: rows.map((row) => row.id) }, userId: user.sub },
      select: { activityId: true, status: true },
    });
    const signupMap = new Map(signups.map((s) => [s.activityId, s.status]));

    return {
      items: rows.map((activity) => ({
        id: activity.id,
        clubId: activity.clubId,
        clubName: clubNames.get(activity.clubId) ?? '',
        title: activity.title,
        startAt: activity.startAt.toISOString(),
        place: activity.place ?? '',
        viewerSignupStatus: signupMap.get(activity.id) ?? null,
      })),
    };
  }

  // ------------------------------------------------------------------ 内部

  /** 报名截止：显式截止时间优先，否则默认为活动开始前 24 小时。 */
  private effectiveRsvpDeadline(activity: {
    rsvpDeadlineAt: Date | null;
    startAt: Date;
  }): Date {
    return (
      activity.rsvpDeadlineAt ??
      new Date(activity.startAt.getTime() - 24 * 60 * 60 * 1000)
    );
  }

  /** 候补位次：按 signupAt、id 排序，位次从 1 开始。 */
  private async waitlistPosition(
    activityId: string,
    signup: { id: string; signupAt: Date },
  ): Promise<number> {
    const ahead = await this.prisma.activitySignup.count({
      where: {
        activityId,
        status: 'waitlist',
        OR: [
          { signupAt: { lt: signup.signupAt } },
          { signupAt: signup.signupAt, id: { lt: signup.id } },
        ],
      },
    });
    return ahead + 1;
  }

  private async toActivitySummaries(
    rows: Array<{
      id: string;
      clubId: string;
      title: string;
      status: string;
      startAt: Date;
      endAt: Date | null;
      place: string | null;
      quota: number;
      joinedCount: number;
      waitlistCount: number;
      rsvpDeadlineAt: Date | null;
      waitlistEnabled: boolean;
      archivedAt: Date | null;
    }>,
    user: JwtPayload,
  ) {
    const signups = await this.prisma.activitySignup.findMany({
      where: { activityId: { in: rows.map((row) => row.id) }, userId: user.sub },
    });
    const signupMap = new Map(signups.map((signup) => [signup.activityId, signup]));
    const now = Date.now();

    return rows.map((row) => {
      const signup = signupMap.get(row.id);
      const status = signup?.status === 'joined' || signup?.status === 'waitlist' ? signup.status : null;
      const closed = Boolean(
        this.effectiveRsvpDeadline(row).getTime() < now,
      );
      const started = row.startAt.getTime() <= now;
      const full = row.joinedCount >= row.quota;
      const canRsvp =
        row.status === 'published' && !started && !closed && !row.archivedAt && (!full || row.waitlistEnabled);
      let reason: string | null = null;
      if (row.status !== 'published') reason = '活动尚未发布';
      else if (started) reason = '活动已开始';
      else if (closed) reason = '报名已截止';
      else if (row.archivedAt) reason = '活动已归档';
      else if (full && !row.waitlistEnabled) reason = '名额已满';

      return {
        id: row.id,
        clubId: row.clubId,
        title: row.title,
        status: row.status as 'draft' | 'published' | 'ongoing' | 'ended' | 'cancelled',
        startAt: row.startAt.toISOString(),
        endAt: (row.endAt ?? row.startAt).toISOString(),
        place: row.place ?? '',
        quota: row.quota,
        joinedCount: row.joinedCount,
        waitlistCount: row.waitlistCount,
        rsvpDeadlineAt: this.effectiveRsvpDeadline(row).toISOString(),
        waitlistEnabled: row.waitlistEnabled,
        archivedAt: row.archivedAt?.toISOString() ?? null,
        viewerSignupStatus: status,
        waitlistPosition: null,
        canRsvp,
        rsvpDisabledReason: reason,
      };
    });
  }
}
