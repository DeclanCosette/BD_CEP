import { Injectable } from '@nestjs/common';
import type { Permission } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import {
  assertNoSensitive,
  assertNoTrade,
  assertPlainText,
} from './content';
import type {
  CreateKbarApplicationDto,
  CreatePostDto,
  KbarListQueryDto,
  LikeDto,
  MemberListQueryDto,
  MyApplicationsQueryDto,
  PatchMemberDto,
  PatchPostDto,
  PinDto,
  PostListQueryDto,
} from './dto';

const PIN_LIMIT = 3;

interface KbarCursor {
  m: number;
  id: string;
  [key: string]: unknown;
}

interface PostCursor {
  p: boolean;
  t: string;
  id: string;
  [key: string]: unknown;
}

interface MemberCursor {
  o: number;
  [key: string]: unknown;
}

@Injectable()
export class KbarsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------- 列表 / 详情 ----------------

  async list(user: JwtPayload, query: KbarListQueryDto) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<KbarCursor>(query.cursor);
    const joinedOnly = query.joined === 'true';
    const q = query.q?.trim();

    const joinedIds = joinedOnly
      ? (
          await this.prisma.kbarMember.findMany({
            where: { userId: user.sub },
            select: { kbarId: true },
          })
        ).map((row) => row.kbarId)
      : null;

    const baseWhere = {
      deletedAt: null,
      ...(joinedIds ? { id: { in: joinedIds } } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' as const } },
              { description: { contains: q, mode: 'insensitive' as const } },
            ],
          }
        : {}),
    };

    const cursorWhere = cursor
      ? {
          OR: [
            { memberCount: { lt: cursor.m } },
            { memberCount: cursor.m, id: { lt: cursor.id } },
          ],
        }
      : undefined;

    const where = cursorWhere ? { AND: [baseWhere, cursorWhere] } : baseWhere;

    const [rows, total] = await Promise.all([
      this.prisma.kbar.findMany({
        where,
        orderBy: [{ memberCount: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      this.prisma.kbar.count({ where: baseWhere }),
    ]);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const ids = pageRows.map((row) => row.id);

    const [memberships, latestPosts, owners] = await Promise.all([
      ids.length
        ? this.prisma.kbarMember.findMany({ where: { kbarId: { in: ids }, userId: user.sub } })
        : Promise.resolve([]),
      ids.length
        ? this.prisma.kbarPost.findMany({
            where: { kbarId: { in: ids }, status: 'published', deletedAt: null },
            orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          })
        : Promise.resolve([]),
      this.directory.usersByIds(pageRows.map((row) => row.ownerId)),
    ]);

    const memberMap = new Map(memberships.map((m) => [m.kbarId, m]));
    const postMap = new Map<string, (typeof latestPosts)[number]>();
    for (const post of latestPosts) {
      if (!postMap.has(post.kbarId)) postMap.set(post.kbarId, post);
    }
    const postAuthors = await this.directory.usersByIds(
      [...postMap.values()].map((post) => post.authorId),
    );

    const items = pageRows.map((row) => {
      const membership = memberMap.get(row.id);
      const canModerate = this.canModerate(user, row.ownerId);
      const latest = postMap.get(row.id);
      const latestVisible = !!membership || canModerate;
      return {
        id: row.id,
        name: row.name,
        icon: row.icon ?? row.name.slice(0, 1),
        description: row.description ?? '',
        memberCount: row.memberCount,
        owner: {
          id: row.ownerId,
          name: owners.get(row.ownerId)?.name ?? '未知成员',
        },
        joined: !!membership,
        myRole: (membership?.role as 'member' | 'owner' | undefined) ?? null,
        latestPost:
          latestVisible && latest
            ? {
                id: latest.id,
                excerpt: this.excerpt(latest.body),
                authorName: postAuthors.get(latest.authorId)?.name ?? '社群成员',
                createdAt: latest.createdAt.toISOString(),
              }
            : null,
        latestPostVisible: latestVisible,
      };
    });

    const nextCursor =
      hasMore && pageRows.length
        ? encodeCursor({
            m: pageRows[pageRows.length - 1].memberCount,
            id: pageRows[pageRows.length - 1].id,
          })
        : null;

    return pageResult(items, nextCursor, total);
  }

  async detail(user: JwtPayload, id: string) {
    const kbar = await this.loadKbar(id);
    const [membership, postCount, owner] = await Promise.all([
      this.prisma.kbarMember.findUnique({ where: { kbarId_userId: { kbarId: id, userId: user.sub } } }),
      this.prisma.kbarPost.count({ where: { kbarId: id, status: 'published', deletedAt: null } }),
      this.directory.userSummary(kbar.ownerId),
    ]);
    const canModerate = this.canModerate(user, kbar.ownerId);
    return {
      id: kbar.id,
      name: kbar.name,
      icon: kbar.icon ?? kbar.name.slice(0, 1),
      description: kbar.description ?? '',
      memberCount: kbar.memberCount,
      postCount,
      owner: { id: kbar.ownerId, name: owner?.name ?? '未知成员' },
      joined: !!membership,
      myRole: (membership?.role as 'member' | 'owner' | undefined) ?? null,
      canPost: !!membership && this.has(user, 'kbars.post.create'),
      canModerate,
      createdAt: kbar.createdAt.toISOString(),
    };
  }

  async apply(user: JwtPayload, dto: CreateKbarApplicationDto, meta: RequestMeta) {
    const name = dto.name.trim();
    const description = dto.description.trim();
    const reason = dto.reason.trim();
    if (
      name.length < 2 ||
      name.length > 30 ||
      description.length < 5 ||
      description.length > 200 ||
      reason.length < 10 ||
      reason.length > 300
    ) {
      throw new DomainError(
        'VALIDATION_FAILED',
        '请填写完整的社群名称、简介与申请理由（名称 2—30 字、简介 5—200 字、理由 10—300 字）',
        undefined,
        422,
      );
    }

    const pending = await this.prisma.kbarApplication.findFirst({
      where: { applicantId: user.sub, status: 'pending' },
    });
    if (pending) {
      throw new DomainError('KBAR_APPLY_PENDING', '你已有一条正在审核的开吧申请', undefined, 409);
    }

    const existingKbar = await this.prisma.kbar.findFirst({
      where: { name, deletedAt: null },
    });
    if (existingKbar) {
      throw new DomainError('CONFLICT_DUPLICATE', '已存在同名社群', { name }, 409);
    }
    const existingApplication = await this.prisma.kbarApplication.findFirst({
      where: { name, status: 'pending' },
    });
    if (existingApplication) {
      throw new DomainError('CONFLICT_DUPLICATE', '已有同名的开吧申请在审核', { name }, 409);
    }

    const app = await this.prisma.$transaction(async (tx) => {
      const row = await tx.kbarApplication.create({
        data: {
          applicantId: user.sub,
          name,
          description,
          reason,
          status: 'pending',
        },
      });
      await tx.contentReview.create({
        data: {
          targetType: 'kbar_apply',
          targetId: row.id,
          status: 'pending',
          submittedBy: user.sub,
        },
      });
      return row;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'kbar.application.sumbited',
      targetType: 'kbar_apply',
      targetId: app.id,
      after: { name },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });

    return {
      id: app.id,
      name: app.name,
      description: app.description,
      reason: app.reason,
      status: app.status,
      createdAt: app.createdAt.toISOString(),
    };
  }

  async myApplications(user: JwtPayload, query: MyApplicationsQueryDto) {
    const limit = parseLimit(query.limit);
    const rows = await this.prisma.kbarApplication.findMany({
      where: { applicantId: user.sub },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    const items = rows.map((row) => ({
      id: row.id,
      name: row.name,
      description: row.description,
      reason: row.reason,
      status: row.status,
      reviewReason: row.status === 'rejected' ? row.reviewReason : null,
      kbarId: row.status === 'approved' ? row.kbarId : null,
      reviewedAt: row.reviewedAt ? row.reviewedAt.toISOString() : null,
      createdAt: row.createdAt.toISOString(),
    }));
    return pageResult(items, null);
  }

  async deleteKbar(user: JwtPayload, id: string, meta: RequestMeta): Promise<void> {
    if (user.role !== 'admin' && user.role !== 'reviewer') {
      throw new DomainError('FORBIDDEN_ROLE', '仅管理员或审核员可删除社群', undefined, 403);
    }
    const kbar = await this.prisma.kbar.findUnique({ where: { id } });
    if (!kbar) {
      throw new DomainError('KBAR_NOT_FOUND', '社群不存在或已被删除', undefined, 404);
    }
    if (kbar.deletedAt) return;

    await this.prisma.kbar.update({
      where: { id },
      data: { deletedAt: new Date(), deletedBy: user.sub },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'kbar.deleted',
      targetType: 'kbar',
      targetId: id,
      after: { name: kbar.name },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });

    const members = await this.prisma.kbarMember.findMany({
      where: { kbarId: id },
      select: { userId: true },
    });
    const userIds = members.map((row) => row.userId);
    if (userIds.length > 0) {
      await this.outbox.publish(
        'notification.requested',
        {
          type: 'system.notice',
          userIds,
          title: `社群「${kbar.name}」已被管理员删除`,
          body: '该社群已从 K 吧列表移除，内容不再可见。',
          link: '/kbars',
          dedupeKey: `kbar.deleted:${id}`,
        },
        user.sub,
      );
    }
  }

  // ---------------- 成员关系 ----------------

  async join(user: JwtPayload, kbarId: string, meta: RequestMeta) {
    const kbar = await this.loadKbar(kbarId);
    const existing = await this.prisma.kbarMember.findUnique({
      where: { kbarId_userId: { kbarId, userId: user.sub } },
    });
    if (existing) {
      return {
        kbarId,
        joined: true,
        role: existing.role,
        memberCount: kbar.memberCount,
        joinedAt: existing.createdAt.toISOString(),
      };
    }

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        const member = await tx.kbarMember.create({
          data: { kbarId, userId: user.sub, role: 'member' },
        });
        const updated = await tx.kbar.update({
          where: { id: kbarId },
          data: { memberCount: { increment: 1 } },
        });
        return { member, memberCount: updated.memberCount };
      });

      await this.audit.record({
        actorId: user.sub,
        action: 'kbar.member.joined',
        targetType: 'kbar_member',
        targetId: result.member.id,
        after: { kbarId, userId: user.sub, role: 'member' },
        ip: meta.ip,
        ua: meta.ua,
        requestId: meta.requestId,
      });
      await this.outbox.publish('kbar.member.joined', { kbarId, userId: user.sub }, user.sub);

      return {
        kbarId,
        joined: true,
        role: 'member',
        memberCount: result.memberCount,
        joinedAt: result.member.createdAt.toISOString(),
      };
    } catch (error) {
      // 并发加入：唯一约束兜底，返回当前状态。
      if ((error as { code?: string }).code === 'P2002') {
        const [member, current] = await Promise.all([
          this.prisma.kbarMember.findUnique({ where: { kbarId_userId: { kbarId, userId: user.sub } } }),
          this.prisma.kbar.findUnique({ where: { id: kbarId, deletedAt: null } }),
        ]);
        return {
          kbarId,
          joined: true,
          role: member?.role ?? 'member',
          memberCount: current?.memberCount ?? kbar.memberCount,
          joinedAt: member?.createdAt.toISOString() ?? new Date().toISOString(),
        };
      }
      throw error;
    }
  }

  async leave(user: JwtPayload, kbarId: string, meta: RequestMeta): Promise<void> {
    await this.loadKbar(kbarId);
    const member = await this.prisma.kbarMember.findUnique({
      where: { kbarId_userId: { kbarId, userId: user.sub } },
    });
    if (!member) return;
    if (member.role === 'owner') {
      throw new DomainError('CONFLICT_DUPLICATE', '吧主需先转让吧主身份才能退出', undefined, 409);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.kbarMember.delete({ where: { id: member.id } });
      const current = await tx.kbar.findUnique({ where: { id: kbarId }, select: { memberCount: true } });
      await tx.kbar.update({
        where: { id: kbarId },
        data: { memberCount: Math.max((current?.memberCount ?? 1) - 1, 0) },
      });
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'kbar.member.left',
      targetType: 'kbar_member',
      targetId: member.id,
      before: { kbarId, userId: user.sub, role: member.role },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('kbar.member.left', { kbarId, userId: user.sub }, user.sub);
  }

  async members(user: JwtPayload, kbarId: string, query: MemberListQueryDto) {
    const kbar = await this.loadKbar(kbarId);
    if (!this.canModerate(user, kbar.ownerId)) {
      throw new DomainError('FORBIDDEN_ROLE', '仅吧主或管理员可查看成员名单', undefined, 403);
    }
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<MemberCursor>(query.cursor);
    const offset = cursor?.o ?? 0;

    const rows = await this.prisma.kbarMember.findMany({ where: { kbarId } });
    rows.sort((a, b) => {
      if (a.role !== b.role) return a.role === 'owner' ? -1 : 1;
      const diff = a.createdAt.getTime() - b.createdAt.getTime();
      return diff !== 0 ? diff : a.id.localeCompare(b.id);
    });

    const page = rows.slice(offset, offset + limit);
    const users = await this.directory.usersByIds(page.map((row) => row.userId));
    const items = page.map((row) => {
      const info = users.get(row.userId);
      return {
        id: row.userId,
        name: info?.name ?? '未知成员',
        avatarUrl: null,
        dept: info?.deptName ?? '',
        joinedAt: row.createdAt.toISOString(),
        role: row.role,
      };
    });
    const nextOffset = offset + page.length;
    return pageResult(
      items,
      nextOffset < rows.length ? encodeCursor({ o: nextOffset }) : null,
      rows.length,
    );
  }

  async patchMember(
    user: JwtPayload,
    kbarId: string,
    targetUserId: string,
    dto: PatchMemberDto,
    meta: RequestMeta,
  ) {
    const kbar = await this.loadKbar(kbarId);
    if (!this.canModerate(user, kbar.ownerId)) {
      throw new DomainError('FORBIDDEN_ROLE', '仅吧主或管理员可管理成员', undefined, 403);
    }
    const target = await this.prisma.kbarMember.findUnique({
      where: { kbarId_userId: { kbarId, userId: targetUserId } },
    });
    if (!target) {
      throw new DomainError('NOT_FOUND', '目标用户不是本社群成员', undefined, 404);
    }
    if (!dto.role && dto.removed === undefined) {
      throw new DomainError('VALIDATION_FAILED', '请指定 role 或 removed', undefined, 422);
    }

    if (dto.role === 'owner') {
      if (target.role === 'owner') {
        return this.memberPatchResult(kbarId, targetUserId, 'owner', false, kbar.memberCount);
      }
      const updated = await this.prisma.$transaction(async (tx) => {
        if (kbar.ownerId !== targetUserId) {
          await tx.kbarMember.updateMany({ where: { kbarId, role: 'owner' }, data: { role: 'member' } });
        }
        const member = await tx.kbarMember.update({
          where: { id: target.id },
          data: { role: 'owner' },
        });
        const row = await tx.kbar.update({ where: { id: kbarId }, data: { ownerId: targetUserId } });
        return { member, memberCount: row.memberCount };
      });

      await this.audit.record({
        actorId: user.sub,
        action: 'kbar.member.role.changed',
        targetType: 'kbar_member',
        targetId: target.id,
        before: { kbarId, userId: targetUserId, role: target.role, ownerId: kbar.ownerId },
        after: { kbarId, userId: targetUserId, role: 'owner', ownerId: targetUserId },
        ip: meta.ip,
        ua: meta.ua,
        requestId: meta.requestId,
      });
      await this.outbox.publish(
        'kbar.member.role.changed',
        { kbarId, userId: targetUserId, beforeRole: target.role, afterRole: 'owner' },
        user.sub,
      );
      return this.memberPatchResult(kbarId, targetUserId, 'owner', false, updated.memberCount);
    }

    if (dto.removed) {
      if (target.role === 'owner') {
        throw new DomainError('CONFLICT_DUPLICATE', '不能移除吧主，请先转让', undefined, 409);
      }
      if (targetUserId === user.sub) {
        throw new DomainError('CONFLICT_DUPLICATE', '不能移除自己', undefined, 409);
      }
      const updated = await this.prisma.$transaction(async (tx) => {
        await tx.kbarMember.delete({ where: { id: target.id } });
        const current = await tx.kbar.findUnique({ where: { id: kbarId }, select: { memberCount: true } });
        const row = await tx.kbar.update({
          where: { id: kbarId },
          data: { memberCount: Math.max((current?.memberCount ?? 1) - 1, 0) },
        });
        return row.memberCount;
      });

      await this.audit.record({
        actorId: user.sub,
        action: 'kbar.member.removed',
        targetType: 'kbar_member',
        targetId: target.id,
        before: { kbarId, userId: targetUserId, role: target.role },
        ip: meta.ip,
        ua: meta.ua,
        requestId: meta.requestId,
      });
      await this.outbox.publish('kbar.member.removed', { kbarId, userId: targetUserId }, user.sub);
      return this.memberPatchResult(kbarId, targetUserId, target.role, true, updated);
    }

    return this.memberPatchResult(kbarId, targetUserId, target.role, false, kbar.memberCount);
  }

  // ---------------- 动态 ----------------

  async posts(user: JwtPayload, kbarId: string, query: PostListQueryDto) {
    const kbar = await this.loadKbar(kbarId);
    const membership = await this.prisma.kbarMember.findUnique({
      where: { kbarId_userId: { kbarId, userId: user.sub } },
    });
    const moderator = this.canModerate(user, kbar.ownerId);
    if (!membership && !moderator) {
      throw new DomainError('KBAR_NOT_MEMBER', '加入社群后才能查看动态', { kbarId }, 403);
    }

    const status = query.status ?? 'published';
    const statuses =
      status === 'all'
        ? ['published', 'pending', 'hidden']
        : status === 'pending'
          ? ['pending']
          : status === 'hidden'
            ? ['hidden']
            : ['published'];
    // 非吧主/管理员只能看到自己的待审动态；隐藏动态仅吧主/管理员可见。
    if (status === 'hidden' && !moderator) {
      throw new DomainError('FORBIDDEN_ROLE', '仅吧主或管理员可查看已隐藏动态', undefined, 403);
    }
    const ownOnly = !moderator && status !== 'published';

    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<PostCursor>(query.cursor);
    const after = cursor
      ? {
          OR: [
            { createdAt: { lt: new Date(cursor.t) } },
            { createdAt: new Date(cursor.t), id: { lt: cursor.id } },
          ],
        }
      : undefined;
    const cursorClause = after
      ? cursor!.p
        ? { OR: [{ pinned: false }, { pinned: true, AND: [after] }] }
        : { pinned: false, AND: [after] }
      : undefined;

    const where = {
      kbarId,
      deletedAt: null,
      status: { in: statuses },
      ...(ownOnly ? { authorId: user.sub } : {}),
      ...(cursorClause ? { AND: [cursorClause] } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.kbarPost.findMany({
        where,
        orderBy: [{ pinned: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      this.prisma.kbarPost.count({
        where: { kbarId, deletedAt: null, status: { in: statuses }, ...(ownOnly ? { authorId: user.sub } : {}) },
      }),
    ]);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const [authors, reactions] = await Promise.all([
      this.directory.usersByIds(pageRows.map((row) => row.authorId)),
      pageRows.length
        ? this.prisma.reaction.findMany({
            where: {
              targetType: 'kbar_post',
              targetId: { in: pageRows.map((row) => row.id) },
              userId: user.sub,
              kind: 'like',
            },
          })
        : Promise.resolve([]),
    ]);
    const liked = new Set(reactions.map((row) => row.targetId));

    const items = pageRows.map((row) => {
      const info = authors.get(row.authorId);
      return {
        id: row.id,
        kbarId: row.kbarId,
        author: {
          id: row.authorId,
          name: info?.name ?? '社群成员',
          dept: info?.deptName ?? '',
          avatarUrl: null,
        },
        body: row.body,
        likeCount: row.likeCount,
        likedByMe: liked.has(row.id),
        pinned: row.pinned,
        status: row.status,
        createdAt: row.createdAt.toISOString(),
        updatedAt: row.updatedAt.toISOString(),
      };
    });

    const last = pageRows[pageRows.length - 1];
    return pageResult(
      items,
      hasMore && last
        ? encodeCursor({ p: last.pinned, t: last.createdAt.toISOString(), id: last.id })
        : null,
      total,
    );
  }

  async createPost(user: JwtPayload, kbarId: string, dto: CreatePostDto, meta: RequestMeta) {
    const kbar = await this.loadKbar(kbarId);
    const membership = await this.prisma.kbarMember.findUnique({
      where: { kbarId_userId: { kbarId, userId: user.sub } },
    });
    if (!membership) {
      throw new DomainError('KBAR_NOT_MEMBER', '加入社群后才能发布动态', { kbarId }, 403);
    }

    const body = assertPlainText(dto.body, 400, '动态');
    assertNoSensitive(body);
    if (!kbar.name.includes('养宠')) assertNoTrade(body);

    const duplicate = await this.prisma.kbarPost.findFirst({
      where: {
        kbarId,
        authorId: user.sub,
        body,
        createdAt: { gte: new Date(Date.now() - 10 * 60 * 1000) },
      },
    });
    if (duplicate) {
      throw new DomainError('CONFLICT_DUPLICATE', '请勿重复发布相同内容', undefined, 409);
    }

    const preScreen = await this.isPreScreenEnabled();
    const published = user.role === 'admin' || !preScreen;

    const result = await this.prisma.$transaction(async (tx) => {
      const post = await tx.kbarPost.create({
        data: {
          kbarId,
          authorId: user.sub,
          body,
          status: published ? 'published' : 'pending',
        },
      });
      let reviewId: string | null = null;
      if (!published) {
        const review = await tx.contentReview.create({
          data: {
            targetType: 'kbar_post',
            targetId: post.id,
            status: 'pending',
            submittedBy: user.sub,
          },
        });
        reviewId = review.id;
      }
      return { post, reviewId };
    });

    await this.audit.record({
      actorId: user.sub,
      action: published ? 'kbar.post.published' : 'kbar.post.submitted',
      targetType: 'kbar_post',
      targetId: result.post.id,
      after: { kbarId, authorId: user.sub, status: result.post.status, reviewId: result.reviewId },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish(
      published ? 'kbar.post.published' : 'kbar.post.submitted',
      { postId: result.post.id, kbarId, authorId: user.sub },
      user.sub,
    );

    return {
      id: result.post.id,
      kbarId,
      status: result.post.status,
      reviewId: result.reviewId,
      createdAt: result.post.createdAt.toISOString(),
    };
  }

  async likePost(user: JwtPayload, postId: string, dto: LikeDto) {
    const post = await this.prisma.kbarPost.findFirst({ where: { id: postId, deletedAt: null } });
    if (!post) {
      throw new DomainError('KBAR_POST_NOT_FOUND', '动态不存在或已被删除', undefined, 404);
    }
    if (post.status !== 'published') {
      throw new DomainError('CONFLICT_DUPLICATE', '该动态当前不可点赞', undefined, 409);
    }
    const kbar = await this.loadKbar(post.kbarId);
    const membership = await this.prisma.kbarMember.findUnique({
      where: { kbarId_userId: { kbarId: post.kbarId, userId: user.sub } },
    });
    if (!membership && !this.canModerate(user, kbar.ownerId)) {
      throw new DomainError('KBAR_NOT_MEMBER', '加入社群后才能点赞', undefined, 403);
    }

    const key = {
      targetType_targetId_userId_kind: {
        targetType: 'kbar_post',
        targetId: postId,
        userId: user.sub,
        kind: 'like',
      },
    };
    const existing = await this.prisma.reaction.findUnique({ where: key });

    let likeCount = post.likeCount;
    if (dto.liked && !existing) {
      likeCount = await this.prisma.$transaction(async (tx) => {
        await tx.reaction.create({
          data: { targetType: 'kbar_post', targetId: postId, userId: user.sub, kind: 'like' },
        });
        const row = await tx.kbarPost.update({
          where: { id: postId },
          data: { likeCount: { increment: 1 } },
        });
        return row.likeCount;
      });
      await this.outbox.publish('kbar.post.liked', { postId, kbarId: post.kbarId }, user.sub);
    } else if (!dto.liked && existing) {
      likeCount = await this.prisma.$transaction(async (tx) => {
        await tx.reaction.delete({ where: { id: existing.id } });
        const current = await tx.kbarPost.findUnique({ where: { id: postId }, select: { likeCount: true } });
        const row = await tx.kbarPost.update({
          where: { id: postId },
          data: { likeCount: Math.max((current?.likeCount ?? 1) - 1, 0) },
        });
        return row.likeCount;
      });
      await this.outbox.publish('kbar.post.unliked', { postId, kbarId: post.kbarId }, user.sub);
    }

    return { postId, liked: dto.liked, likeCount };
  }

  async deletePost(user: JwtPayload, postId: string, reason: string | undefined, meta: RequestMeta): Promise<void> {
    const post = await this.prisma.kbarPost.findFirst({ where: { id: postId, deletedAt: null } });
    if (!post) return;

    const kbar = await this.loadKbar(post.kbarId);
    const isAuthor = post.authorId === user.sub;
    const moderator = this.canModerate(user, kbar.ownerId);
    if (!isAuthor && !moderator) {
      throw new DomainError('FORBIDDEN_ROLE', '没有权限删除该动态', undefined, 403);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.kbarPost.update({
        where: { id: postId },
        data: { status: 'deleted', deletedAt: new Date() },
      });
      await tx.contentReview.updateMany({
        where: { targetType: 'kbar_post', targetId: postId, status: 'pending' },
        data: { status: 'rejected', reason: '动态已被删除', reviewedAt: new Date() },
      });
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'kbar.post.deleted',
      targetType: 'kbar_post',
      targetId: postId,
      before: { kbarId: post.kbarId, status: post.status, authorId: post.authorId },
      after: { status: 'deleted', reason: reason?.slice(0, 200) },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('kbar.post.deleted', { postId, kbarId: post.kbarId }, user.sub);
  }

  async pinPost(
    user: JwtPayload,
    kbarId: string,
    postId: string,
    dto: PinDto,
    meta: RequestMeta,
  ) {
    const kbar = await this.loadKbar(kbarId);
    const post = await this.prisma.kbarPost.findFirst({
      where: { id: postId, kbarId, deletedAt: null },
    });
    if (!post) {
      throw new DomainError('KBAR_POST_NOT_FOUND', '动态不存在或已被删除', undefined, 404);
    }
    if (!this.canModerate(user, kbar.ownerId)) {
      throw new DomainError('FORBIDDEN_ROLE', '仅吧主或管理员可置顶动态', undefined, 403);
    }
    if (post.status !== 'published' && dto.pinned) {
      throw new DomainError('CONFLICT_DUPLICATE', '仅已发布动态可置顶', undefined, 409);
    }

    if (dto.pinned && !post.pinned) {
      const pinnedCount = await this.prisma.kbarPost.count({
        where: { kbarId, pinned: true, deletedAt: null },
      });
      if (pinnedCount >= PIN_LIMIT) {
        await this.audit.record({
          actorId: user.sub,
          action: 'kbar.post.pin.limit.reached',
          targetType: 'kbar_post',
          targetId: postId,
          after: { kbarId, limit: PIN_LIMIT },
          ip: meta.ip,
          ua: meta.ua,
          requestId: meta.requestId,
        });
        throw new DomainError('CONFLICT_DUPLICATE', `每个社群最多置顶 ${PIN_LIMIT} 条动态`, { limit: PIN_LIMIT }, 409);
      }
    }

    const updated = await this.prisma.kbarPost.update({
      where: { id: postId },
      data: { pinned: dto.pinned },
    });

    await this.audit.record({
      actorId: user.sub,
      action: dto.pinned ? 'kbar.post.pinned' : 'kbar.post.unpinned',
      targetType: 'kbar_post',
      targetId: postId,
      before: { pinned: post.pinned },
      after: { pinned: updated.pinned, kbarId },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish(
      dto.pinned ? 'kbar.post.pinned' : 'kbar.post.unpinned',
      { postId, kbarId },
      user.sub,
    );

    return {
      postId,
      kbarId,
      pinned: updated.pinned,
      pinnedAt: updated.pinned ? updated.updatedAt.toISOString() : null,
    };
  }

  async patchPost(
    user: JwtPayload,
    kbarId: string,
    postId: string,
    dto: PatchPostDto,
    meta: RequestMeta,
  ) {
    const kbar = await this.loadKbar(kbarId);
    const post = await this.prisma.kbarPost.findFirst({
      where: { id: postId, kbarId, deletedAt: null },
    });
    if (!post) {
      throw new DomainError('KBAR_POST_NOT_FOUND', '动态不存在或已被删除', undefined, 404);
    }
    if (!this.canModerate(user, kbar.ownerId)) {
      throw new DomainError('FORBIDDEN_ROLE', '仅吧主或管理员可隐藏动态', undefined, 403);
    }
    if (post.status === 'deleted') {
      throw new DomainError('CONFLICT_DUPLICATE', '已删除动态不可恢复', undefined, 409);
    }
    if (dto.status === 'published' && post.status === 'pending') {
      throw new DomainError('CONFLICT_DUPLICATE', '待审动态需审核通过后才能发布', undefined, 409);
    }
    const reason = dto.reason?.trim();
    if (dto.status === 'hidden' && (!reason || reason.length < 2)) {
      throw new DomainError('VALIDATION_FAILED', '隐藏动态需填写至少 2 字理由', undefined, 422);
    }
    if (post.status === dto.status) {
      return {
        postId,
        status: post.status,
        previousStatus: post.status,
        updatedAt: post.updatedAt.toISOString(),
      };
    }

    const updated = await this.prisma.kbarPost.update({
      where: { id: postId },
      data: { status: dto.status },
    });

    await this.audit.record({
      actorId: user.sub,
      action: dto.status === 'hidden' ? 'kbar.post.hidden' : 'kbar.post.restored',
      targetType: 'kbar_post',
      targetId: postId,
      before: { status: post.status },
      after: { status: updated.status, reason: reason?.slice(0, 200) },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish(
      dto.status === 'hidden' ? 'kbar.post.hidden' : 'kbar.post.restored',
      { postId, kbarId, reason },
      user.sub,
    );

    return {
      postId,
      status: updated.status,
      previousStatus: post.status,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  // ---------------- 内部 ----------------

  private async loadKbar(id: string) {
    const kbar = await this.prisma.kbar.findUnique({ where: { id, deletedAt: null } });
    if (!kbar) {
      throw new DomainError('KBAR_NOT_FOUND', '社群不存在或已被删除', undefined, 404);
    }
    return kbar;
  }

  private canModerate(user: JwtPayload, ownerId: string): boolean {
    if (user.role === 'admin') return true;
    return ownerId === user.sub;
  }

  private has(user: JwtPayload, permission: Permission): boolean {
    return (user.permissions ?? []).includes(permission);
  }

  private excerpt(body: string): string {
    const text = body.replace(/\s+/g, ' ').trim();
    return text.length > 28 ? `${text.slice(0, 28)}…` : text;
  }

  private async isPreScreenEnabled(): Promise<boolean> {
    const setting = await this.prisma.adminSetting.findUnique({ where: { key: 'review.preScreen' } });
    if (!setting) return false;
    const value = setting.value as unknown;
    if (value === true) return true;
    if (value && typeof value === 'object') {
      const obj = value as Record<string, unknown>;
      return obj.enabled === true || obj.preScreen === true;
    }
    return false;
  }

  private memberPatchResult(
    kbarId: string,
    userId: string,
    role: string,
    removed: boolean,
    memberCount: number,
  ) {
    return {
      kbarId,
      userId,
      role,
      removed,
      memberCount,
      updatedAt: new Date().toISOString(),
    };
  }
}
