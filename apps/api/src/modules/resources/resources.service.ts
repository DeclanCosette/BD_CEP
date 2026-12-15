import { Injectable } from '@nestjs/common';
import { Prisma, type Resource } from '@prisma/client';
import type { JwtPayload } from '../../common/request-types';
import type { RequestMeta } from '../../common/decorators';
import { DomainError, badRequest } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import { StorageService } from '../../infra/storage.service';
import {
  CreateResourceDto,
  CreateResourceRequestDto,
  ConfirmResourceDto,
  UpdateResourceDto,
  type ResourceKindValue,
} from './dto';

interface OwnerSummary {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  department: string;
}

interface MediaSummary {
  id: string;
  url: string;
  alt: string;
}

const STATUS_VALUES = ['all', 'available', 'reserved', 'completed', 'offline'] as const;
type StatusFilter = (typeof STATUS_VALUES)[number];

const PHONE_PATTERN = /(?:1[3-9]\d{9}|(?:微信|wechat|weixin|wx)\s*[:：]?\s*[A-Za-z0-9_-]{4,})/i;
const URL_PATTERN = /(?:https?:\/\/|www\.)\S+/i;

@Injectable()
export class ResourcesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly storage: StorageService,
  ) {}

  // ---------------- 列表 ----------------

  async list(
    user: JwtPayload,
    query: { kind?: string; status?: string; q?: string; cursor?: string; limit?: string | number },
  ) {
    const kind = this.normalizeKindFilter(query.kind);
    const status = this.normalizeStatusFilter(query.status, false);
    const keyword = (query.q ?? '').trim();
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<{ t: string; id: string }>(query.cursor);

    const where: Prisma.ResourceWhereInput = {
      deletedAt: null,
      status: status === 'all' ? { in: ['available', 'reserved', 'completed'] } : status,
      ...(kind !== 'all' ? { kind } : {}),
      ...(keyword
        ? {
            OR: [
              { title: { contains: keyword, mode: 'insensitive' } },
              { description: { contains: keyword, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(cursor
        ? {
            AND: [
              {
                OR: [
                  { createdAt: { lt: new Date(cursor.t) } },
                  { createdAt: new Date(cursor.t), id: { lt: cursor.id } },
                ],
              },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.resource.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore
      ? encodeCursor({ t: pageRows[pageRows.length - 1].createdAt.toISOString(), id: pageRows[pageRows.length - 1].id })
      : null;

    const items = await this.hydrateList(pageRows, user.sub);
    const total = cursor
      ? undefined
      : await this.prisma.resource.count({
          where: {
            deletedAt: null,
            status: status === 'all' ? { in: ['available', 'reserved', 'completed'] } : status,
            ...(kind !== 'all' ? { kind } : {}),
            ...(keyword
              ? {
                  OR: [
                    { title: { contains: keyword, mode: 'insensitive' as const } },
                    { description: { contains: keyword, mode: 'insensitive' as const } },
                  ],
                }
              : {}),
          },
        });
    return pageResult(items, nextCursor, total);
  }

  async mine(
    user: JwtPayload,
    query: { status?: string; cursor?: string; limit?: string | number },
  ) {
    const status = this.normalizeStatusFilter(query.status, true);
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<{ t: string; id: string }>(query.cursor);

    const where: Prisma.ResourceWhereInput = {
      ownerId: user.sub,
      ...(status !== 'all' ? { status } : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(cursor.t) } },
              { createdAt: new Date(cursor.t), id: { lt: cursor.id } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.resource.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore
      ? encodeCursor({ t: pageRows[pageRows.length - 1].createdAt.toISOString(), id: pageRows[pageRows.length - 1].id })
      : null;

    const requests = await this.prisma.resourceRequest.findMany({
      where: { resourceId: { in: pageRows.map((r) => r.id) } },
      orderBy: { createdAt: 'asc' },
    });
    const mediaMap = await this.mediaMap(pageRows.map((r) => r.mediaId));

    const items = pageRows.map((row) => {
      const own = requests.filter((r) => r.resourceId === row.id);
      const accepted = own.find((r) => r.status === 'accepted');
      return {
        id: row.id,
        title: row.title,
        kind: row.kind,
        description: row.description,
        status: row.status,
        media: row.mediaId ? mediaMap.get(row.mediaId) ?? null : null,
        requestCount: own.filter((r) => r.status === 'pending' || r.status === 'accepted').length,
        pendingCount: own.filter((r) => r.status === 'pending').length,
        acceptedRequestId: accepted?.id ?? null,
        createdAt: row.createdAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null,
      };
    });

    const total = cursor ? undefined : await this.prisma.resource.count({ where: { ownerId: user.sub, ...(status !== 'all' ? { status } : {}) } });
    return pageResult(items, nextCursor, total);
  }

  async myRequests(
    user: JwtPayload,
    query: { status?: string; cursor?: string; limit?: string | number },
  ) {
    const status = (query.status ?? 'all').trim();
    if (status !== 'all' && !['pending', 'accepted', 'rejected', 'cancelled'].includes(status)) {
      throw new DomainError('VALIDATION_FAILED', '申请状态筛选不合法', { status }, 422);
    }
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<{ t: string; id: string }>(query.cursor);

    const where: Prisma.ResourceRequestWhereInput = {
      requesterId: user.sub,
      ...(status !== 'all' ? { status } : {}),
      ...(cursor
        ? {
            OR: [
              { createdAt: { lt: new Date(cursor.t) } },
              { createdAt: new Date(cursor.t), id: { lt: cursor.id } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.resourceRequest.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore
      ? encodeCursor({ t: pageRows[pageRows.length - 1].createdAt.toISOString(), id: pageRows[pageRows.length - 1].id })
      : null;

    const resources = await this.prisma.resource.findMany({
      where: { id: { in: pageRows.map((r) => r.resourceId) } },
    });
    const resourceMap = new Map(resources.map((r) => [r.id, r]));
    const mediaMap = await this.mediaMap(resources.map((r) => r.mediaId));
    const ownerMap = await this.ownersMap(resources.map((r) => r.ownerId));

    const items = pageRows.map((row) => {
      const resource = resourceMap.get(row.resourceId);
      return {
        id: row.id,
        resourceId: row.resourceId,
        resource: resource
          ? {
              id: resource.id,
              title: resource.title,
              kind: resource.kind,
              status: resource.status,
              media: resource.mediaId ? mediaMap.get(resource.mediaId) ?? null : null,
              owner: ownerMap.get(resource.ownerId) ?? null,
            }
          : null,
        requestType: 'apply',
        status: row.status,
        message: row.message,
        ownerConfirmedAt: row.handledAt?.toISOString() ?? null,
        requesterConfirmedAt: row.confirmedAt?.toISOString() ?? null,
        decidedAt:
          row.status === 'accepted' || row.status === 'rejected' ? row.updatedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      };
    });

    const total = cursor ? undefined : await this.prisma.resourceRequest.count({ where: { requesterId: user.sub, ...(status !== 'all' ? { status } : {}) } });
    return pageResult(items, nextCursor, total);
  }

  // ---------------- 详情 ----------------

  async detail(user: JwtPayload, id: string) {
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw this.notFound();
    const canManage = this.canManage(user, resource.ownerId);
    if (resource.status === 'offline' && !canManage) throw this.notFound();

    const [ownerMap, mediaMap] = await Promise.all([
      this.ownersMap([resource.ownerId]),
      this.mediaMap([resource.mediaId]),
    ]);
    const owner = ownerMap.get(resource.ownerId) ?? this.fallbackOwner(resource.ownerId);

    const requests = await this.prisma.resourceRequest.findMany({
      where: { resourceId: resource.id },
      orderBy: { createdAt: 'asc' },
      take: 100,
    });
    const requesters = await this.ownersMap(requests.map((r) => r.requesterId));

    const mine = requests.find((r) => r.requesterId === user.sub) ?? null;
    const activeMine = mine && (mine.status === 'pending' || mine.status === 'accepted') ? mine : null;
    const isOwner = resource.ownerId === user.sub;
    const acceptedAny = requests.find((r) => r.status === 'accepted') ?? null;

    const viewer = {
      isOwner,
      canRequest: resource.status === 'available' && !isOwner && !activeMine,
      canWaitlist: false,
      canManage,
      myRequestId: activeMine?.id ?? null,
      myWaitlistPosition: null as number | null,
      canComplete:
        resource.status === 'reserved' &&
        !!acceptedAny &&
        (isOwner
          ? !acceptedAny.handledAt
          : !!activeMine &&
            activeMine.id === acceptedAny.id &&
            !activeMine.confirmedAt),
    };

    return {
      id: resource.id,
      title: resource.title,
      kind: resource.kind,
      description: resource.description ?? '',
      want: resource.want,
      status: resource.status,
      media: resource.mediaId ? mediaMap.get(resource.mediaId) ?? null : null,
      owner,
      viewer,
      waitlistCount: 0,
      requestCount: requests.filter((r) => r.status === 'pending' || r.status === 'accepted').length,
      myRequestStatus: mine?.status ?? null,
      myRequest:
        !isOwner && activeMine
          ? {
              id: activeMine.id,
              status: activeMine.status,
              message: activeMine.message,
              ownerConfirmedAt: activeMine.handledAt?.toISOString() ?? null,
              requesterConfirmedAt: activeMine.confirmedAt?.toISOString() ?? null,
              createdAt: activeMine.createdAt.toISOString(),
            }
          : null,
      requests: canManage
        ? requests.map((row) => ({
            id: row.id,
            resourceId: row.resourceId,
            requester: requesters.get(row.requesterId) ?? this.fallbackOwner(row.requesterId),
            requestType: 'apply',
            waitlistPosition: null,
            status: row.status,
            message: row.message,
            ownerConfirmedAt: row.handledAt?.toISOString() ?? null,
            requesterConfirmedAt: row.confirmedAt?.toISOString() ?? null,
            decidedAt:
              row.status === 'accepted' || row.status === 'rejected'
                ? row.updatedAt.toISOString()
                : null,
            createdAt: row.createdAt.toISOString(),
          }))
        : [],
      createdAt: resource.createdAt.toISOString(),
      completedAt: resource.completedAt?.toISOString() ?? null,
    };
  }

  // ---------------- 发布 / 编辑 ----------------

  async create(user: JwtPayload, dto: CreateResourceDto, meta: RequestMeta) {
    const kind = this.normalizeKind(dto.kind);
    const want = this.normalizeWant(kind, dto.want);
    this.assertClean(dto.description, '描述');
    if (dto.mediaId) await this.assertMedia(dto.mediaId, user.sub);

    const created = await this.prisma.resource.create({
      data: {
        title: dto.title.trim(),
        kind,
        description: dto.description.trim(),
        want,
        ownerId: user.sub,
        status: 'available',
        mediaId: dto.mediaId ?? null,
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'resource.created',
      targetType: 'resource',
      targetId: created.id,
      after: { resourceId: created.id, ownerId: user.sub, kind, mediaId: created.mediaId },
      ...meta,
    });
    await this.outbox.publish('resource.created', {
      resourceId: created.id,
      ownerId: user.sub,
      kind,
      status: created.status,
    }, user.sub);
    await this.publishReindex(created.id, 'upsert');

    return {
      id: created.id,
      title: created.title,
      kind: created.kind,
      status: created.status,
      ownerId: created.ownerId,
      createdAt: created.createdAt.toISOString(),
    };
  }

  async update(user: JwtPayload, id: string, dto: UpdateResourceDto, meta: RequestMeta) {
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw this.notFound();
    if (resource.ownerId !== user.sub) {
      throw new DomainError('FORBIDDEN_SCOPE', '只有发布者可以编辑该资源', undefined, 403);
    }
    if (resource.status === 'completed' || resource.status === 'offline') {
      throw new DomainError('RESOURCE_NOT_AVAILABLE', '当前状态不允许编辑', { status: resource.status }, 409);
    }

    const kind = dto.kind !== undefined ? this.normalizeKind(dto.kind) : (resource.kind as ResourceKindValue);
    const want =
      dto.want !== undefined || dto.kind !== undefined
        ? this.normalizeWant(kind, dto.want !== undefined ? dto.want : resource.want)
        : resource.want;
    if (dto.description !== undefined) this.assertClean(dto.description, '描述');
    if (dto.mediaId) await this.assertMedia(dto.mediaId, user.sub);

    const updated = await this.prisma.resource.update({
      where: { id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title.trim() } : {}),
        ...(dto.kind !== undefined ? { kind } : {}),
        ...(dto.description !== undefined ? { description: dto.description.trim() } : {}),
        ...(dto.want !== undefined || dto.kind !== undefined ? { want } : {}),
        ...(dto.mediaId !== undefined ? { mediaId: dto.mediaId || null } : {}),
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'resource.updated',
      targetType: 'resource',
      targetId: id,
      before: { title: resource.title, kind: resource.kind, status: resource.status },
      after: { title: updated.title, kind: updated.kind, status: updated.status },
      ...meta,
    });
    await this.outbox.publish('resource.created', {
      resourceId: id,
      ownerId: updated.ownerId,
      kind: updated.kind,
      status: updated.status,
      action: 'upsert',
    }, user.sub);
    await this.publishReindex(id, 'upsert');

    return {
      id: updated.id,
      title: updated.title,
      kind: updated.kind,
      description: updated.description,
      want: updated.want,
      status: updated.status,
      mediaId: updated.mediaId,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  // ---------------- 申请 ----------------

  async request(
    user: JwtPayload,
    id: string,
    dto: CreateResourceRequestDto,
    meta: RequestMeta,
  ) {
    const type = dto.type ?? 'apply';
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw this.notFound();
    if (resource.ownerId === user.sub) {
      badRequest('不能申请自己发布的资源');
    }
    if (type === 'waitlist') {
      // 数据模型暂未提供 waitlist_position，v1.0 先不支持候补。
      throw new DomainError('RESOURCE_NOT_AVAILABLE', '当前版本暂不支持候补', undefined, 409);
    }
    if (resource.status !== 'available') {
      throw new DomainError(
        'RESOURCE_NOT_AVAILABLE',
        resource.status === 'reserved' ? '该资源已被预定，暂时不能重复申请' : '该资源当前不可申请',
        { status: resource.status },
        409,
      );
    }
    if (dto.message) this.assertClean(dto.message, '申请附言');

    const existing = await this.prisma.resourceRequest.findUnique({
      where: { resourceId_requesterId: { resourceId: id, requesterId: user.sub } },
    });
    if (existing && (existing.status === 'pending' || existing.status === 'accepted')) {
      throw new DomainError('CONFLICT_DUPLICATE', '你已申请过该资源', undefined, 409);
    }

    const request = existing
      ? await this.prisma.resourceRequest.update({
          where: { id: existing.id },
          data: {
            status: 'pending',
            message: dto.message?.trim() || null,
            handledAt: null,
            confirmedAt: null,
          },
        })
      : await this.prisma.resourceRequest.create({
          data: {
            resourceId: id,
            requesterId: user.sub,
            status: 'pending',
            message: dto.message?.trim() || null,
          },
        });

    await this.audit.record({
      actorId: user.sub,
      action: 'resource.requested',
      targetType: 'resource_request',
      targetId: request.id,
      after: { resourceId: id, requestId: request.id, requesterId: user.sub },
      ...meta,
    });
    await this.outbox.publish('resource.requested', {
      resourceId: id,
      requestId: request.id,
      requesterId: user.sub,
      ownerId: resource.ownerId,
    }, user.sub);

    await this.notify(resource.ownerId, {
      type: 'system.notice',
      title: '收到新的资源申请',
      body: `有同事申请了「${resource.title}」，可在资源详情中处理。`,
      link: `/resources?focus=${resource.id}`,
      dedupeKey: `resource-request:${request.id}:${request.updatedAt.getTime()}`,
    });

    return {
      id: request.id,
      resourceId: request.resourceId,
      requestType: 'apply',
      waitlistPosition: null,
      status: request.status,
      message: request.message,
      createdAt: request.createdAt.toISOString(),
    };
  }

  // ---------------- 确认 / 完成 / 取消 ----------------

  async confirm(user: JwtPayload, id: string, dto: ConfirmResourceDto, meta: RequestMeta) {
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw this.notFound();
    const request = await this.prisma.resourceRequest.findUnique({ where: { id: dto.requestId } });
    if (!request || request.resourceId !== id) {
      throw new DomainError('RESOURCE_REQUEST_NOT_FOUND', '申请不存在或不属于该资源', undefined, 404);
    }

    const isOwner = resource.ownerId === user.sub;
    const isRequester = request.requesterId === user.sub;
    const manage = this.hasPermission(user, 'resources.manage');

    if (dto.action === 'accept' || dto.action === 'reject' || dto.action === 'handover') {
      if (!isOwner && !manage) {
        throw new DomainError('FORBIDDEN_SCOPE', '只有发布者可以处理申请', undefined, 403);
      }
    } else if (!isOwner && !isRequester) {
      throw new DomainError('FORBIDDEN_SCOPE', '只有交接双方可以执行该操作', undefined, 403);
    }

    if (dto.action === 'accept') {
      if (resource.status !== 'available') throw this.invalidState(resource.status);
      if (request.status !== 'pending') throw this.invalidRequestState(request.status);
      if (request.requesterId === resource.ownerId) throw this.invalidRequestState(request.status);

      await this.prisma.$transaction(async (tx) => {
        const locked = await tx.resource.updateMany({
          where: { id, status: 'available' },
          data: { status: 'reserved' },
        });
        if (locked.count === 0) throw this.invalidState('reserved');
        const accepted = await tx.resourceRequest.updateMany({
          where: { id: request.id, status: 'pending' },
          data: { status: 'accepted' },
        });
        if (accepted.count === 0) throw this.invalidRequestState('changed');
        await tx.resourceRequest.updateMany({
          where: { resourceId: id, id: { not: request.id }, status: 'pending' },
          data: { status: 'rejected' },
        });
      });

      await this.audit.record({
        actorId: user.sub,
        action: 'resource.confirmed',
        targetType: 'resource',
        targetId: id,
        after: { resourceId: id, requestId: request.id, action: 'accept' },
        ...meta,
      });
      await this.outbox.publish('resource.confirmed', {
        resourceId: id,
        requestId: request.id,
        action: 'accept',
        ownerId: resource.ownerId,
        requesterId: request.requesterId,
      }, user.sub);
      await this.notify(request.requesterId, {
        type: 'system.notice',
        title: '资源申请已通过',
        body: `「${resource.title}」的申请已被接受，请与发布者确认交接。`,
        link: `/resources?focus=${resource.id}`,
        dedupeKey: `resource-confirm:${request.id}:accept`,
      });
      return this.confirmResult(id, 'reserved', request.id, false);
    }

    if (dto.action === 'reject') {
      if (request.status !== 'pending') throw this.invalidRequestState(request.status);
      await this.prisma.resourceRequest.update({
        where: { id: request.id },
        data: { status: 'rejected' },
      });
      await this.audit.record({
        actorId: user.sub,
        action: 'resource.confirmed',
        targetType: 'resource',
        targetId: id,
        after: { resourceId: id, requestId: request.id, action: 'reject', note: dto.note ?? null },
        ...meta,
      });
      await this.outbox.publish('resource.confirmed', {
        resourceId: id,
        requestId: request.id,
        action: 'reject',
        ownerId: resource.ownerId,
        requesterId: request.requesterId,
      }, user.sub);
      await this.notify(request.requesterId, {
        type: 'system.notice',
        title: '资源申请未通过',
        body: `「${resource.title}」的申请未被接受。`,
        link: `/resources?focus=${resource.id}`,
        dedupeKey: `resource-confirm:${request.id}:reject`,
      });
      return this.confirmResult(id, resource.status, request.id, false);
    }

    if (dto.action === 'handover') {
      if (request.status !== 'accepted') throw this.invalidRequestState(request.status);
      await this.prisma.$transaction(async (tx) => {
        await tx.resourceRequest.update({
          where: { id: request.id },
          data: { handledAt: request.handledAt ?? new Date() },
        });
        const fresh = await tx.resourceRequest.findUnique({ where: { id: request.id } });
        if (fresh?.handledAt && fresh?.confirmedAt) {
          await tx.resource.updateMany({
            where: { id, status: 'reserved' },
            data: { status: 'completed', completedAt: new Date() },
          });
        }
      });
      const fresh = await this.prisma.resourceRequest.findUnique({ where: { id: request.id } });
      const completed = !!(fresh?.handledAt && fresh?.confirmedAt);
      await this.audit.record({
        actorId: user.sub,
        action: 'resource.confirmed',
        targetType: 'resource',
        targetId: id,
        after: { resourceId: id, requestId: request.id, action: 'handover' },
        ...meta,
      });
      await this.outbox.publish('resource.confirmed', {
        resourceId: id,
        requestId: request.id,
        action: 'handover',
      }, user.sub);
      if (completed) {
        await this.audit.record({
          actorId: user.sub,
          action: 'resource.completed',
          targetType: 'resource',
          targetId: id,
          after: { resourceId: id, requestId: request.id, ownerId: resource.ownerId, requesterId: request.requesterId },
          ...meta,
        });
        await this.outbox.publish('resource.completed', {
          resourceId: id,
          requestId: request.id,
          ownerId: resource.ownerId,
          requesterId: request.requesterId,
        }, user.sub);
        await this.publishReindex(id, 'delete');
        await this.notify(request.requesterId, {
          type: 'system.notice',
          title: '资源交接已完成',
          body: `「${resource.title}」已完成双方确认。`,
          link: `/resources?focus=${resource.id}`,
          dedupeKey: `resource-completed:${request.id}`,
        });
      }
      return this.confirmResult(id, completed ? 'completed' : 'reserved', request.id, completed);
    }

    if (dto.action === 'complete') {
      if (request.status !== 'accepted') throw this.invalidRequestState(request.status);
      if (resource.status !== 'reserved') throw this.invalidState(resource.status);

      await this.prisma.$transaction(async (tx) => {
        await tx.resourceRequest.update({
          where: { id: request.id },
          data: isOwner ? { handledAt: request.handledAt ?? new Date() } : { confirmedAt: request.confirmedAt ?? new Date() },
        });
        const fresh = await tx.resourceRequest.findUnique({ where: { id: request.id } });
        if (fresh?.handledAt && fresh?.confirmedAt) {
          await tx.resource.updateMany({
            where: { id, status: 'reserved' },
            data: { status: 'completed', completedAt: new Date() },
          });
        }
      });

      const fresh = await this.prisma.resourceRequest.findUnique({ where: { id: request.id } });
      const completed = !!(fresh?.handledAt && fresh?.confirmedAt);
      if (completed) {
        await this.audit.record({
          actorId: user.sub,
          action: 'resource.completed',
          targetType: 'resource',
          targetId: id,
          after: { resourceId: id, requestId: request.id, ownerId: resource.ownerId, requesterId: request.requesterId },
          ...meta,
        });
        await this.outbox.publish('resource.completed', {
          resourceId: id,
          requestId: request.id,
          ownerId: resource.ownerId,
          requesterId: request.requesterId,
        }, user.sub);
        await this.publishReindex(id, 'delete');
        const other = isOwner ? request.requesterId : resource.ownerId;
        await this.notify(other, {
          type: 'system.notice',
          title: '资源交接已完成',
          body: `「${resource.title}」已完成双方确认。`,
          link: `/resources?focus=${resource.id}`,
          dedupeKey: `resource-completed:${request.id}`,
        });
      }
      return this.confirmResult(id, completed ? 'completed' : 'reserved', request.id, completed);
    }

    // cancel
    if (request.status !== 'pending' && request.status !== 'accepted') {
      throw this.invalidRequestState(request.status);
    }
    await this.prisma.$transaction(async (tx) => {
      await tx.resourceRequest.update({ where: { id: request.id }, data: { status: 'cancelled' } });
      if (request.status === 'accepted' && resource.status === 'reserved') {
        await tx.resource.updateMany({ where: { id, status: 'reserved' }, data: { status: 'available' } });
      }
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'resource.confirmed',
      targetType: 'resource',
      targetId: id,
      after: { resourceId: id, requestId: request.id, action: 'cancel' },
      ...meta,
    });
    await this.outbox.publish('resource.confirmed', {
      resourceId: id,
      requestId: request.id,
      action: 'cancel',
    }, user.sub);
    return this.confirmResult(id, request.status === 'accepted' ? 'available' : resource.status, request.id, false);
  }

  // ---------------- 下架 ----------------

  async offline(user: JwtPayload, id: string, meta: RequestMeta): Promise<void> {
    const resource = await this.prisma.resource.findUnique({ where: { id } });
    if (!resource) throw this.notFound();
    if (!this.canManage(user, resource.ownerId)) {
      throw new DomainError('FORBIDDEN_SCOPE', '只有发布者或管理员可以下架资源', undefined, 403);
    }
    if (resource.status === 'offline') return;

    const accepted = await this.prisma.resourceRequest.findFirst({
      where: { resourceId: id, status: 'accepted' },
    });
    if (accepted) {
      throw new DomainError('RESOURCE_NOT_AVAILABLE', '存在进行中的交接，暂不能下架', undefined, 409);
    }

    await this.prisma.resource.update({
      where: { id },
      data: { status: 'offline', offlineAt: new Date() },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'resource.offline',
      targetType: 'resource',
      targetId: id,
      before: { status: resource.status },
      after: { status: 'offline' },
      ...meta,
    });
    await this.outbox.publish('resource.offline', { resourceId: id, actorId: user.sub }, user.sub);
    await this.publishReindex(id, 'delete');
  }

  // ---------------- 辅助 ----------------

  private async hydrateList(rows: Resource[], userId: string) {
    if (rows.length === 0) return [];
    const [owners, media, requests] = await Promise.all([
      this.ownersMap(rows.map((r) => r.ownerId)),
      this.mediaMap(rows.map((r) => r.mediaId)),
      this.prisma.resourceRequest.findMany({ where: { resourceId: { in: rows.map((r) => r.id) } } }),
    ]);

    return rows.map((row) => {
      const own = requests.filter((r) => r.resourceId === row.id);
      const mine = own.find((r) => r.requesterId === userId) ?? null;
      return {
        id: row.id,
        title: row.title,
        kind: row.kind,
        description: row.description,
        want: row.want,
        status: row.status,
        media: row.mediaId ? media.get(row.mediaId) ?? null : null,
        owner: owners.get(row.ownerId) ?? this.fallbackOwner(row.ownerId),
        requestCount: own.filter((r) => r.status === 'pending' || r.status === 'accepted').length,
        myRequestStatus: mine?.status ?? null,
        waitlistCount: 0,
        myWaitlistPosition: null as number | null,
        isMine: row.ownerId === userId,
        createdAt: row.createdAt.toISOString(),
        completedAt: row.completedAt?.toISOString() ?? null,
      };
    });
  }

  private async ownersMap(ids: Array<string | null | undefined>): Promise<Map<string, OwnerSummary>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (unique.length === 0) return new Map();
    const users = await this.directory.usersByIds(unique);
    const map = new Map<string, OwnerSummary>();
    for (const [id, user] of users) {
      map.set(id, {
        id,
        displayName: user.name,
        avatarUrl: user.avatarKey ? this.storage.publicUrl(user.avatarKey) : null,
        department: user.deptName ?? '',
      });
    }
    return map;
  }

  private async mediaMap(ids: Array<string | null | undefined>): Promise<Map<string, MediaSummary>> {
    const unique = [...new Set(ids.filter((id): id is string => !!id))];
    if (unique.length === 0) return new Map();
    const assets = await this.prisma.mediaAsset.findMany({
      where: { id: { in: unique }, deletedAt: null },
    });
    const map = new Map<string, MediaSummary>();
    for (const asset of assets) {
      map.set(asset.id, { id: asset.id, url: this.storage.publicUrl(asset.key), alt: '' });
    }
    return map;
  }

  private async assertMedia(mediaId: string, userId: string): Promise<void> {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    if (!asset || asset.deletedAt) badRequest('图片不存在或已失效', { mediaId });
    if (asset.status !== 'ready') badRequest('图片尚未处理完成', { mediaId });
    if (asset.ownerId && asset.ownerId !== userId) badRequest('只能使用本人上传的图片', { mediaId });
  }

  private normalizeKind(raw: string): ResourceKindValue {
    const value = raw === 'gift' ? 'give' : raw;
    if (value !== 'give' && value !== 'borrow' && value !== 'swap') {
      throw new DomainError('VALIDATION_FAILED', '资源方式不合法', { kind: raw }, 422);
    }
    return value;
  }

  private normalizeKindFilter(raw?: string): 'all' | ResourceKindValue {
    const value = (raw ?? 'all').trim();
    if (value === 'all') return 'all';
    if (value === 'gift' || value === 'give') return 'give';
    if (value === 'borrow' || value === 'swap') return value;
    throw new DomainError('VALIDATION_FAILED', '资源类型筛选不合法', { kind: raw }, 422);
  }

  private normalizeStatusFilter(raw: string | undefined, allowOffline: boolean): StatusFilter {
    const value = (raw ?? 'all').trim();
    const allowed = allowOffline
      ? STATUS_VALUES
      : (['all', 'available', 'reserved', 'completed'] as const);
    if (!(allowed as readonly string[]).includes(value)) {
      throw new DomainError('VALIDATION_FAILED', '资源状态筛选不合法', { status: raw }, 422);
    }
    return value as StatusFilter;
  }

  private normalizeWant(kind: ResourceKindValue, want?: string | null): string | null {
    if (kind === 'swap') {
      const text = (want ?? '').trim();
      if (text.length < 2 || text.length > 50) {
        badRequest('交换资源需要填写 2—50 字的期望交换内容');
      }
      return text;
    }
    return null;
  }

  private assertClean(text: string, field: string): void {
    if (URL_PATTERN.test(text) || PHONE_PATTERN.test(text)) {
      badRequest(`${field}中不能包含外部链接或联系方式`);
    }
  }

  private hasPermission(user: JwtPayload, permission: string): boolean {
    return (user.permissions ?? []).includes(permission as never);
  }

  private canManage(user: JwtPayload, ownerId: string): boolean {
    return ownerId === user.sub || this.hasPermission(user, 'resources.manage');
  }

  private confirmResult(resourceId: string, resourceStatus: string, requestId: string, completed: boolean) {
    return this.prisma.resourceRequest.findUnique({ where: { id: requestId } }).then((request) => ({
      resourceId,
      resourceStatus,
      request: request
        ? {
            id: request.id,
            status: request.status,
            ownerConfirmedAt: request.handledAt?.toISOString() ?? null,
            requesterConfirmedAt: request.confirmedAt?.toISOString() ?? null,
            decidedAt:
              request.status === 'accepted' || request.status === 'rejected'
                ? request.updatedAt.toISOString()
                : null,
          }
        : null,
      completed,
    }));
  }

  private async notify(
    userId: string,
    input: { type: string; title: string; body: string; link?: string; dedupeKey: string },
  ): Promise<void> {
    try {
      await this.prisma.notification.create({
        data: {
          userId,
          type: input.type,
          title: input.title,
          body: input.body,
          link: input.link ?? null,
          channel: 'inapp',
          dedupeKey: input.dedupeKey,
        },
      });
    } catch {
      /* 通知失败不影响主流程；dedupeKey 冲突时忽略 */
    }
  }

  private async publishReindex(resourceId: string, action: 'upsert' | 'delete'): Promise<void> {
    await this.outbox.publish('search.reindex', {
      type: 'resources',
      id: resourceId,
      action,
    });
  }

  private notFound(): DomainError {
    return new DomainError('RESOURCE_NOT_FOUND', '内容不存在或已被删除', undefined, 404);
  }

  private invalidState(status: string): DomainError {
    return new DomainError('RESOURCE_NOT_AVAILABLE', '该资源当前状态不允许此操作', { status }, 409);
  }

  private invalidRequestState(status: string): DomainError {
    return new DomainError('RESOURCE_NOT_AVAILABLE', '该申请当前状态不允许此操作', { status }, 409);
  }

  private fallbackOwner(id: string): OwnerSummary {
    return { id, displayName: '同事', avatarUrl: null, department: '' };
  }
}
