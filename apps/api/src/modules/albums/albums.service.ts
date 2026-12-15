import { Injectable } from '@nestjs/common';
import type { Album, MediaAsset, Photo } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, parseLimit } from '../../common/pagination';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import { StorageService } from '../../infra/storage.service';
import type { JwtPayload } from '../../common/request-types';
import type { RequestMeta } from '../../common/decorators';
import type { AddPhotoDto, CreateAlbumDto, ReorderPhotosDto, SetCoverDto, UpdateAlbumDto } from './dto';

const PHOTO_LIMIT = 500;
const MAX_DEPARTMENTS = 20;
const DAY_MS = 86_400_000;

interface ListQuery {
  visibility?: string;
  sort?: string;
  cursor?: string;
  limit?: string | number;
}

type AlbumRow = Album;
type PhotoRow = Photo;
type AssetRow = Pick<MediaAsset, 'id' | 'key' | 'mime' | 'width' | 'height' | 'variants' | 'ownerId' | 'status' | 'deletedAt'>;

@Injectable()
export class AlbumsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------- 列表 / 详情 ----------------

  async list(user: JwtPayload, query: ListQuery) {
    const admin = user.role === 'admin';
    const visibility = query.visibility === 'mine' || query.visibility === 'department' ? query.visibility : 'all';
    const sort = query.sort === 'oldest' ? 'oldest' : 'latest';
    const limit = parseLimit(query.limit, 20, 100);
    const cursor = decodeCursor<{ date?: string | null; id?: string }>(query.cursor);

    const base: Record<string, unknown> = { deletedAt: null };
    if (visibility === 'mine') {
      base.ownerId = user.sub;
    } else if (visibility === 'department') {
      base.visibility = 'department';
      if (!admin) base.departmentIds = { hasSome: await this.scopeIds(user.sub) };
    } else if (!admin) {
      const scope = await this.scopeIds(user.sub);
      base.OR = [
        { visibility: 'all' },
        { ownerId: user.sub },
        { visibility: 'department', departmentIds: { hasSome: scope } },
      ];
    }

    const where: Record<string, unknown> = { ...base };
    if (cursor?.id) {
      const after = this.albumCursorWhere(cursor, sort);
      where.AND = [after];
    }

    const [rows, total] = await Promise.all([
      this.prisma.album.findMany({
        where,
        orderBy:
          sort === 'latest'
            ? [{ date: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }]
            : [{ date: { sort: 'asc', nulls: 'last' } }, { id: 'asc' }],
        take: limit + 1,
      }),
      this.prisma.album.count({ where: base }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor = hasMore && last ? encodeCursor({ date: last.date?.toISOString() ?? null, id: last.id }) : null;

    const [owners, covers] = await Promise.all([
      this.directory.usersByIds(page.map((a) => a.ownerId)),
      this.coverUrls(page, 'card'),
    ]);

    let photoTotal: number | undefined;
    if (!query.cursor) {
      const sum = await this.prisma.album.aggregate({ where: base, _sum: { photoCount: true } });
      photoTotal = sum._sum.photoCount ?? 0;
    }

    const result: Record<string, unknown> = {
      items: page.map((album) => this.toSummary(album, owners.get(album.ownerId)?.name ?? '成员', covers.get(album.id) ?? null)),
      nextCursor,
      total,
    };
    if (photoTotal !== undefined) result.photoTotal = photoTotal;
    return result;
  }

  async detail(user: JwtPayload, id: string) {
    const album = await this.findVisible(user, id);
    const admin = user.role === 'admin';
    const owner = await this.directory.userSummary(album.ownerId);
    const covers = await this.coverUrls([album], 'full');
    return {
      ...this.toSummary(album, owner?.name ?? '成员', covers.get(album.id) ?? null),
      departmentIds: album.departmentIds,
      canManage: this.canManage(user, album),
      canDelete: admin,
      createdAt: album.createdAt.toISOString(),
    };
  }

  async photos(user: JwtPayload, id: string, query: { cursor?: string; limit?: string | number }) {
    const album = await this.findVisible(user, id);
    const limit = parseLimit(query.limit, 60, 100);
    const cursor = decodeCursor<{ sort?: number; id?: string }>(query.cursor);

    const where: Record<string, unknown> = { albumId: album.id, deletedAt: null };
    if (cursor && typeof cursor.sort === 'number' && cursor.id) {
      where.OR = [
        { sort: { gt: cursor.sort } },
        { sort: cursor.sort, id: { gt: cursor.id } },
      ];
    }

    const [rows, total] = await Promise.all([
      this.prisma.photo.findMany({ where, orderBy: [{ sort: 'asc' }, { id: 'asc' }], take: limit + 1 }),
      query.cursor ? Promise.resolve(undefined) : this.prisma.photo.count({ where: { albumId: album.id, deletedAt: null } }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor = hasMore && last ? encodeCursor({ sort: last.sort, id: last.id }) : null;
    const items = await this.toPhotoItems(page, album);
    const result: Record<string, unknown> = { items, nextCursor };
    if (total !== undefined) result.total = total;
    return result;
  }

  // ---------------- 相册写操作 ----------------

  async create(user: JwtPayload, dto: CreateAlbumDto, meta: RequestMeta) {
    const title = this.validateTitle(dto.title);
    const description = this.validateDescription(dto.description);
    const date = this.validateDate(dto.date);
    const departmentIds = await this.validateDepartments(dto.visibility, dto.departmentIds);

    const album = await this.prisma.album.create({
      data: {
        id: randomUUID(),
        title,
        description,
        date,
        visibility: dto.visibility,
        departmentIds,
        ownerId: user.sub,
        photoCount: 0,
        version: 1,
      },
    });
    const owner = await this.directory.userSummary(user.sub);

    await this.audit.record({
      actorId: user.sub,
      action: 'album.created',
      targetType: 'album',
      targetId: album.id,
      after: { title, visibility: dto.visibility, departmentIds },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('album.created', { albumId: album.id, visibility: album.visibility, actorId: user.sub }, user.sub);

    return {
      id: album.id,
      title: album.title,
      visibility: album.visibility,
      photoCount: album.photoCount,
      owner: { id: owner?.id ?? album.ownerId, name: owner?.name ?? '成员' },
      version: album.version,
      createdAt: album.createdAt.toISOString(),
    };
  }

  async update(user: JwtPayload, id: string, dto: UpdateAlbumDto, ifMatch: string | undefined, meta: RequestMeta) {
    const album = await this.findVisible(user, id);
    this.assertManage(user, album);
    this.assertVersion(album, dto.version, ifMatch);

    const before: Record<string, unknown> = {};
    const after: Record<string, unknown> = {};

    let title = album.title;
    if (dto.title !== undefined) {
      title = this.validateTitle(dto.title);
      if (title !== album.title) {
        before.title = album.title;
        after.title = title;
      }
    }
    let description = album.description;
    if (dto.description !== undefined) {
      description = this.validateDescription(dto.description);
      if (description !== album.description) {
        before.description = album.description;
        after.description = description;
      }
    }
    let date = album.date;
    if (dto.date !== undefined) {
      date = this.validateDate(dto.date);
      if (date?.getTime() !== album.date?.getTime()) {
        before.date = album.date?.toISOString() ?? null;
        after.date = date.toISOString();
      }
    }
    let visibility = album.visibility;
    let departmentIds = album.departmentIds;
    if (dto.visibility !== undefined || dto.departmentIds !== undefined) {
      visibility = dto.visibility ?? album.visibility;
      departmentIds = await this.validateDepartments(
        visibility as 'all' | 'department',
        dto.departmentIds ?? (visibility === 'all' ? [] : album.departmentIds),
      );
      if (visibility !== album.visibility) {
        before.visibility = album.visibility;
        after.visibility = visibility;
      }
      if (JSON.stringify(departmentIds) !== JSON.stringify(album.departmentIds)) {
        before.departmentIds = album.departmentIds;
        after.departmentIds = departmentIds;
      }
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const count = await tx.album.updateMany({
        where: { id: album.id, version: dto.version, deletedAt: null },
        data: {
          title,
          description,
          date,
          visibility,
          departmentIds,
          version: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      if (count.count === 0) throw new DomainError('CONFLICT_VERSION', '相册已被修改，请刷新后重试', undefined, 409);
      return tx.album.findUniqueOrThrow({ where: { id: album.id } });
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'album.updated',
      targetType: 'album',
      targetId: album.id,
      before,
      after,
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('album.updated', { albumId: album.id, changedFields: Object.keys(after), actorId: user.sub }, user.sub);

    return {
      id: updated.id,
      title: updated.title,
      visibility: updated.visibility,
      departmentIds: updated.departmentIds,
      version: updated.version,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async remove(user: JwtPayload, id: string, ifMatch: string | undefined, meta: RequestMeta): Promise<void> {
    const album = await this.prisma.album.findUnique({ where: { id } });
    if (!album) throw new DomainError('ALBUM_NOT_FOUND', '相册不存在或已删除', { albumId: id }, 404);
    if (user.role !== 'admin') throw new DomainError('FORBIDDEN_ROLE', '仅管理员可删除相册', undefined, 403);
    if (album.deletedAt) return;
    this.assertVersion(album, album.version, ifMatch);
    const now = new Date();
    await this.prisma.$transaction(async (tx) => {
      await tx.album.updateMany({
        where: { id, deletedAt: null },
        data: {
          deletedAt: now,
          photoCount: 0,
          coverPhotoId: null,
          coverKey: null,
          version: { increment: 1 },
          updatedAt: now,
        },
      });
      await tx.photo.updateMany({ where: { albumId: id, deletedAt: null }, data: { deletedAt: now } });
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'album.deleted',
      targetType: 'album',
      targetId: id,
      before: { title: album.title, photoCount: album.photoCount },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('album.deleted', { albumId: id, actorId: user.sub }, user.sub);
  }

  // ---------------- 照片写操作 ----------------

  async addPhoto(user: JwtPayload, id: string, dto: AddPhotoDto, meta: RequestMeta) {
    const album = await this.findVisible(user, id);
    this.assertManage(user, album);
    const admin = user.role === 'admin';
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id: dto.mediaId } });
    if (!asset || asset.deletedAt) {
      throw new DomainError('VALIDATION_FAILED', '媒体不存在或已失效', { mediaId: dto.mediaId }, 422);
    }
    if (asset.ownerId && asset.ownerId !== user.sub && !admin) {
      throw new DomainError('ALBUM_FORBIDDEN', '不能绑定他人上传的媒体', { mediaId: asset.id }, 403);
    }
    if (asset.status !== 'ready') {
      throw new DomainError('PHOTO_UPLOAD_INCOMPLETE', '媒体仍在处理中，请稍后重试', { mediaId: asset.id }, 409);
    }
    if (!asset.mime.startsWith('image/')) {
      throw new DomainError('VALIDATION_FAILED', '只能上传图片文件', { mime: asset.mime }, 422);
    }
    if (album.photoCount >= PHOTO_LIMIT) {
      throw new DomainError('PHOTO_LIMIT_EXCEEDED', `单个相册最多 ${PHOTO_LIMIT} 张照片`, { limit: PHOTO_LIMIT }, 409);
    }

    const existing = await this.prisma.photo.findFirst({ where: { albumId: album.id, mediaId: asset.id } });
    if (existing && !existing.deletedAt) {
      return this.toAddPhotoResponse(existing, asset, album.photoCount);
    }
    const boundElsewhere = await this.prisma.photo.findFirst({
      where: { mediaId: asset.id, deletedAt: null, albumId: { not: album.id } },
    });
    if (boundElsewhere) {
      throw new DomainError('CONFLICT_DUPLICATE', '该媒体已绑定其他相册', { mediaId: asset.id, albumId: boundElsewhere.albumId }, 409);
    }

    const caption = this.normalizeCaption(dto.caption);
    const created = await this.prisma.$transaction(async (tx) => {
      // 预签名阶段若未记录归属，由首个绑定者认领，后续绑定他人媒体即 403。
      if (!asset.ownerId) {
        await tx.mediaAsset.update({ where: { id: asset.id }, data: { ownerId: user.sub } });
      }
      const max = await tx.photo.aggregate({
        where: { albumId: album.id, deletedAt: null },
        _max: { sort: true },
      });
      const sort = (max._max.sort ?? 0) + 10;
      let photo: PhotoRow;
      if (existing) {
        photo = await tx.photo.update({ where: { id: existing.id }, data: { deletedAt: null, caption, sort } });
      } else {
        photo = await tx.photo.create({
          data: { id: randomUUID(), albumId: album.id, mediaId: asset.id, caption, sort },
        });
      }
      const count = await tx.photo.count({ where: { albumId: album.id, deletedAt: null } });
      // 已有照片时不能抢占原封面；首次上传时补一个封面。
      const shouldSetCover = !album.coverPhotoId;
      await tx.album.update({
        where: { id: album.id },
        data: {
          photoCount: count,
          coverPhotoId: shouldSetCover ? photo.id : album.coverPhotoId,
          coverKey: shouldSetCover ? asset.key : album.coverKey,
          version: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      return { photo, count };
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'album.photo.uploaded',
      targetType: 'photo',
      targetId: created.photo.id,
      after: { albumId: album.id, mediaId: asset.id, caption },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish(
      'album.photo.uploaded',
      { albumId: album.id, photoId: created.photo.id, mediaId: asset.id, actorId: user.sub },
      user.sub,
    );

    return this.toAddPhotoResponse(created.photo, asset, created.count);
  }

  async deletePhoto(
    user: JwtPayload,
    id: string,
    photoId: string,
    version: number | undefined,
    ifMatch: string | undefined,
    meta: RequestMeta,
  ) {
    const album = await this.findVisible(user, id);
    this.assertManage(user, album);
    this.assertVersion(album, version, ifMatch);

    const photo = await this.prisma.photo.findFirst({ where: { id: photoId, albumId: album.id, deletedAt: null } });
    if (!photo) throw new DomainError('PHOTO_NOT_FOUND', '照片不存在或已删除', { photoId }, 404);

    const now = new Date();
    const result = await this.prisma.$transaction(async (tx) => {
      const remaining = await tx.photo.findFirst({
        where: { albumId: album.id, deletedAt: null, id: { not: photoId } },
        orderBy: [{ sort: 'asc' }, { id: 'asc' }],
      });
      const count = await tx.photo.count({ where: { albumId: album.id, deletedAt: null, id: { not: photoId } } });
      const coverChanged = album.coverPhotoId === photoId;
      let coverKey = album.coverKey;
      if (coverChanged) {
        coverKey = remaining?.mediaId ? await this.mediaKey(remaining.mediaId) : null;
      }
      await tx.photo.update({ where: { id: photoId }, data: { deletedAt: now } });
      const updated = await tx.album.updateMany({
        where: { id: album.id, deletedAt: null, ...(version !== undefined ? { version } : {}) },
        data: {
          photoCount: count,
          coverPhotoId: coverChanged ? remaining?.id ?? null : album.coverPhotoId,
          coverKey,
          version: { increment: 1 },
          updatedAt: now,
        },
      });
      if (updated.count === 0) throw new DomainError('CONFLICT_VERSION', '相册已被修改，请刷新后重试', undefined, 409);
      return { count, coverPhotoId: coverChanged ? remaining?.id ?? null : album.coverPhotoId };
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'album.photo.deleted',
      targetType: 'photo',
      targetId: photoId,
      before: { albumId: album.id, caption: photo.caption },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('album.photo.deleted', { albumId: album.id, photoId, actorId: user.sub }, user.sub);

    return {
      photoId,
      photoCount: result.count,
      coverPhotoId: result.coverPhotoId,
      deletedAt: now.toISOString(),
    };
  }

  async reorder(user: JwtPayload, id: string, dto: ReorderPhotosDto, ifMatch: string | undefined, meta: RequestMeta) {
    const album = await this.findVisible(user, id);
    this.assertManage(user, album);
    this.assertVersion(album, dto.version, ifMatch);

    const current = await this.prisma.photo.findMany({
      where: { albumId: album.id, deletedAt: null },
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    const ids = dto.photoIds;
    const currentSet = new Set(current.map((p) => p.id));
    const unique = new Set(ids);
    if (
      ids.length !== current.length ||
      unique.size !== ids.length ||
      ids.some((pid) => !currentSet.has(pid))
    ) {
      throw new DomainError('VALIDATION_FAILED', '排序列表必须完整覆盖相册内全部照片', { expected: current.length, received: ids.length }, 422);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      for (let index = 0; index < ids.length; index++) {
        await tx.photo.updateMany({
          where: { id: ids[index], albumId: album.id, deletedAt: null },
          data: { sort: (index + 1) * 10 },
        });
      }
      const count = await tx.album.updateMany({
        where: { id: album.id, version: dto.version, deletedAt: null },
        data: { version: { increment: 1 }, updatedAt: new Date() },
      });
      if (count.count === 0) throw new DomainError('CONFLICT_VERSION', '相册已被修改，请刷新后重试', undefined, 409);
      return tx.album.findUniqueOrThrow({ where: { id: album.id } });
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'album.photo.reordered',
      targetType: 'album',
      targetId: album.id,
      after: { photoIds: ids },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('album.photo.reordered', { albumId: album.id, photoCount: ids.length, actorId: user.sub }, user.sub);

    return {
      albumId: album.id,
      photoCount: updated.photoCount,
      version: updated.version,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async setCover(user: JwtPayload, id: string, dto: SetCoverDto, ifMatch: string | undefined, meta: RequestMeta) {
    const album = await this.findVisible(user, id);
    this.assertManage(user, album);
    this.assertVersion(album, dto.version, ifMatch);

    const photo = await this.prisma.photo.findFirst({ where: { id: dto.photoId, albumId: album.id, deletedAt: null } });
    if (!photo) throw new DomainError('PHOTO_NOT_FOUND', '照片不存在或不属于该相册', { photoId: dto.photoId }, 404);
    const asset = photo.mediaId ? await this.prisma.mediaAsset.findUnique({ where: { id: photo.mediaId } }) : null;
    if (!asset) throw new DomainError('VALIDATION_FAILED', '照片媒体不可用', { photoId: photo.id }, 422);

    const updated = await this.prisma.$transaction(async (tx) => {
      const count = await tx.album.updateMany({
        where: { id: album.id, version: dto.version, deletedAt: null },
        data: {
          coverPhotoId: photo.id,
          coverKey: asset.key,
          version: { increment: 1 },
          updatedAt: new Date(),
        },
      });
      if (count.count === 0) throw new DomainError('CONFLICT_VERSION', '相册已被修改，请刷新后重试', undefined, 409);
      return tx.album.findUniqueOrThrow({ where: { id: album.id } });
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'album.cover.changed',
      targetType: 'album',
      targetId: album.id,
      before: { coverPhotoId: album.coverPhotoId },
      after: { coverPhotoId: photo.id },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish(
      'album.cover.changed',
      { albumId: album.id, beforePhotoId: album.coverPhotoId, afterPhotoId: photo.id, actorId: user.sub },
      user.sub,
    );

    return {
      albumId: album.id,
      coverPhotoId: photo.id,
      coverUrl: await this.signKey(this.variantKey(asset, 'card')),
      version: updated.version,
    };
  }

  // ---------------- 内部 ----------------

  private async findVisible(user: JwtPayload, id: string): Promise<AlbumRow> {
    const album = await this.prisma.album.findUnique({ where: { id } });
    if (!album || album.deletedAt) throw new DomainError('ALBUM_NOT_FOUND', '相册不存在或已删除', { albumId: id }, 404);
    if (user.role === 'admin' || album.ownerId === user.sub) return album;
    if (album.visibility === 'all') return album;
    if (album.visibility === 'department') {
      const scope = await this.scopeIds(user.sub);
      if (album.departmentIds.some((deptId) => scope.includes(deptId))) return album;
    }
    throw new DomainError('ALBUM_NOT_FOUND', '相册不存在或已删除', { albumId: id }, 404);
  }

  private async scopeIds(userId: string): Promise<string[]> {
    return this.directory.deptScopeIds(userId);
  }

  private canManage(user: JwtPayload, album: AlbumRow): boolean {
    return (
      user.role === 'admin' ||
      ((user.role === 'ceo' || user.role === 'reviewer') && album.ownerId === user.sub)
    );
  }

  private assertManage(user: JwtPayload, album: AlbumRow): void {
    if (this.canManage(user, album)) return;
    throw new DomainError('ALBUM_FORBIDDEN', '只有管理员或相册创建者（审核员/CEO）可以管理该相册', { albumId: album.id }, 403);
  }

  private assertVersion(album: AlbumRow, version?: number | null, ifMatch?: string): void {
    if (version !== undefined && version !== null && version !== album.version) {
      throw new DomainError('CONFLICT_VERSION', '相册已被修改，请刷新后重试', { version: album.version }, 409);
    }
    if (!ifMatch) return;
    const exact = ifMatch.match(/^W\/"album-.+-(\d+)"$/);
    if (exact) {
      const parsed = Number(exact[1]);
      // 兼容文档示例中的时间戳 ETag：仅当取值为小整数（即 version）时才参与比较。
      if (parsed < 1_000_000 && parsed !== album.version) {
        throw new DomainError('CONFLICT_VERSION', '相册已被修改，请刷新后重试', { version: album.version }, 409);
      }
    }
  }

  private validateTitle(raw: string): string {
    const title = (raw ?? '').trim();
    if (title.length < 2 || title.length > 40) {
      throw new DomainError('VALIDATION_FAILED', '标题需为 2—40 个字', { field: 'title' }, 422);
    }
    return title;
  }

  private validateDescription(raw?: string | null): string | null {
    const text = (raw ?? '').trim();
    if (text.length > 300) {
      throw new DomainError('VALIDATION_FAILED', '说明最多 300 个字', { field: 'description' }, 422);
    }
    return text ? text : null;
  }

  private normalizeCaption(raw?: string): string | null {
    const text = (raw ?? '').trim();
    if (text.length > 100) {
      throw new DomainError('VALIDATION_FAILED', '照片说明最多 100 个字', { field: 'caption' }, 422);
    }
    return text ? text : null;
  }

  private validateDate(raw: string): Date {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw ?? '')) {
      throw new DomainError('VALIDATION_FAILED', '日期格式应为 YYYY-MM-DD', { field: 'date' }, 422);
    }
    const date = new Date(`${raw}T00:00:00.000Z`);
    if (Number.isNaN(date.getTime())) {
      throw new DomainError('VALIDATION_FAILED', '日期无效', { field: 'date' }, 422);
    }
    const limit = Date.now() + DAY_MS;
    if (date.getTime() > limit) {
      throw new DomainError('VALIDATION_FAILED', '日期不能晚于明天', { field: 'date' }, 422);
    }
    return date;
  }

  private async validateDepartments(
    visibility: 'all' | 'department',
    raw: string[] | undefined,
  ): Promise<string[]> {
    if (visibility === 'all') return [];
    const ids = [...new Set((raw ?? []).filter(Boolean))];
    if (ids.length === 0) {
      throw new DomainError('VALIDATION_FAILED', '指定部门可见时至少选择 1 个部门', { field: 'departmentIds' }, 422);
    }
    if (ids.length > MAX_DEPARTMENTS) {
      throw new DomainError('VALIDATION_FAILED', `最多选择 ${MAX_DEPARTMENTS} 个部门`, { field: 'departmentIds' }, 422);
    }
    const found = await this.prisma.department.findMany({ where: { id: { in: ids } }, select: { id: true } });
    if (found.length !== ids.length) {
      throw new DomainError('VALIDATION_FAILED', '包含不存在的部门', { field: 'departmentIds' }, 422);
    }
    return ids;
  }

  private albumCursorWhere(cursor: { date?: string | null; id?: string }, sort: 'latest' | 'oldest'): Record<string, unknown> {
    const id = cursor.id as string;
    const date = cursor.date ? new Date(cursor.date) : null;
    if (sort === 'latest') {
      if (!date) return { date: null, id: { lt: id } };
      return {
        OR: [
          { date: { lt: date } },
          { date, id: { lt: id } },
          { date: null },
        ],
      };
    }
    if (!date) return { date: null, id: { gt: id } };
    return {
      OR: [
        { date: { gt: date } },
        { date, id: { gt: id } },
        { date: null },
      ],
    };
  }

  private toSummary(album: AlbumRow, ownerName: string, coverUrl: string | null) {
    return {
      id: album.id,
      title: album.title,
      description: album.description,
      coverUrl,
      photoCount: album.photoCount,
      date: album.date ? album.date.toISOString().slice(0, 10) : null,
      visibility: album.visibility as 'all' | 'department',
      owner: { id: album.ownerId, name: ownerName },
      updatedAt: album.updatedAt.toISOString(),
      version: album.version,
    };
  }

  private async coverUrls(albums: AlbumRow[], size: 'card' | 'full'): Promise<Map<string, string>> {
    if (albums.length === 0) return new Map();
    const ids = albums.map((a) => a.id);
    const photos = await this.prisma.photo.findMany({
      where: { albumId: { in: ids }, deletedAt: null },
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
    });
    const firstByAlbum = new Map<string, PhotoRow>();
    for (const photo of photos) {
      if (!firstByAlbum.has(photo.albumId)) firstByAlbum.set(photo.albumId, photo);
    }
    const coverPhotos = new Map<string, PhotoRow>();
    for (const album of albums) {
      if (album.coverPhotoId) {
        const direct = photos.find((p) => p.id === album.coverPhotoId);
        if (direct) coverPhotos.set(album.id, direct);
        else {
          const fallback = firstByAlbum.get(album.id);
          if (fallback) coverPhotos.set(album.id, fallback);
        }
      } else {
        const fallback = firstByAlbum.get(album.id);
        if (fallback) coverPhotos.set(album.id, fallback);
      }
    }
    const mediaIds = [...new Set([...coverPhotos.values()].map((p) => p.mediaId).filter((v): v is string => !!v))];
    const assets = mediaIds.length
      ? await this.prisma.mediaAsset.findMany({ where: { id: { in: mediaIds } } })
      : [];
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    const urls = new Map<string, string>();
    for (const [albumId, photo] of coverPhotos) {
      const asset = photo.mediaId ? assetMap.get(photo.mediaId) : undefined;
      if (asset) urls.set(albumId, await this.signKey(this.variantKey(asset, size)));
    }
    return urls;
  }

  private async toPhotoItems(photos: PhotoRow[], album: AlbumRow) {
    const mediaIds = [...new Set(photos.map((p) => p.mediaId).filter((v): v is string => !!v))];
    const assets = mediaIds.length
      ? await this.prisma.mediaAsset.findMany({ where: { id: { in: mediaIds } } })
      : [];
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    const uploaderIds = [...new Set(assets.map((a) => a.ownerId).filter((v): v is string => !!v))];
    const uploaders = await this.directory.usersByIds([...uploaderIds, album.ownerId]);

    const keys: string[] = [];
    for (const photo of photos) {
      const asset = photo.mediaId ? assetMap.get(photo.mediaId) : undefined;
      if (asset) keys.push(this.variantKey(asset, 'thumb'), this.variantKey(asset, 'card'), this.variantKey(asset, 'full'));
    }
    const signed = await this.signKeys(keys);

    return photos.map((photo) => {
      const asset = photo.mediaId ? assetMap.get(photo.mediaId) : undefined;
      const uploader = (asset?.ownerId ? uploaders.get(asset.ownerId) : undefined) ?? uploaders.get(album.ownerId);
      const thumb = asset ? signed.get(this.variantKey(asset, 'thumb')) ?? this.storage.publicUrl(asset.key) : '';
      const card = asset ? signed.get(this.variantKey(asset, 'card')) ?? this.storage.publicUrl(asset.key) : '';
      const full = asset ? signed.get(this.variantKey(asset, 'full')) ?? this.storage.publicUrl(asset.key) : '';
      return {
        id: photo.id,
        albumId: photo.albumId,
        caption: photo.caption,
        width: asset?.width ?? undefined,
        height: asset?.height ?? undefined,
        urls: { thumb, card, full },
        sort: photo.sort,
        uploadedBy: { id: uploader?.id ?? album.ownerId, name: uploader?.name ?? '成员' },
        createdAt: photo.createdAt.toISOString(),
      };
    });
  }

  private toAddPhotoResponse(photo: PhotoRow, asset: AssetRow, photoCount: number) {
    return {
      id: photo.id,
      albumId: photo.albumId,
      mediaId: asset.id,
      caption: photo.caption,
      sort: photo.sort,
      width: asset.width ?? undefined,
      height: asset.height ?? undefined,
      photoCount,
      createdAt: photo.createdAt.toISOString(),
    };
  }

  private variantKey(asset: { key: string; variants: unknown }, size: 'thumb' | 'card' | 'full'): string {
    const variants = asset.variants as Record<string, unknown> | null;
    if (variants && typeof variants === 'object') {
      const direct = variants[size];
      if (typeof direct === 'string') return direct;
      const px = { thumb: '320', card: '640', full: '1280' }[size];
      const bySize = variants[px];
      if (typeof bySize === 'string') return bySize;
      if (bySize && typeof bySize === 'object') {
        const obj = bySize as Record<string, unknown>;
        for (const candidate of [obj.webp, obj.jpg, obj.key, obj.url]) {
          if (typeof candidate === 'string') return candidate;
        }
      }
    }
    return asset.key;
  }

  private async signKey(key: string): Promise<string> {
    try {
      return await this.storage.presignGet(key, 600);
    } catch {
      return this.storage.publicUrl(key);
    }
  }

  private async signKeys(keys: string[]): Promise<Map<string, string>> {
    const unique = [...new Set(keys.filter(Boolean))];
    const entries = await Promise.all(
      unique.map(async (key) => [key, await this.signKey(key)] as const),
    );
    return new Map(entries);
  }

  private async mediaKey(mediaId: string): Promise<string | null> {
    const asset = await this.prisma.mediaAsset.findUnique({ where: { id: mediaId } });
    return asset?.key ?? null;
  }
}
