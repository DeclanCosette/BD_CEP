import { Injectable } from '@nestjs/common';
import { Prisma, type Festival } from '@prisma/client';
import type { Permission } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, parseLimit } from '../../common/pagination';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type { FestivalBlessingCreateDto, FestivalUpdateDto } from './dto';

interface Actor {
  sub: string;
  permissions: Permission[];
}

interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

const BLESSING_MAX = 120;
const URL_PATTERN = /(https?:\/\/|www\.)\S+/i;
const PHONE_PATTERN = /(?:^|\D)1[3-9]\d{9}(?:\D|$)/;

@Injectable()
export class FestivalService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------- GET /festival/current ----------------
  async current(
    user: Actor,
    query: { festival?: string; cursor?: string; limit?: string },
  ) {
    const limit = parseLimit(query.limit);
    const selected = query.festival
      ? await this.findVisibleFestival(query.festival)
      : await this.pickCurrentFestival();

    const yearList = await this.yearList(selected);
    const [claim, blessings] = await Promise.all([
      selected ? this.claimStatus(selected, user.sub) : Promise.resolve({ claimed: false, claimedAt: null, canClaim: false }),
      selected
        ? this.listBlessings(user, selected, { cursor: query.cursor, limit })
        : Promise.resolve({ items: [], nextCursor: null, total: 0, readOnly: false }),
    ]);

    const configuredPast = selected ? this.toPast(selected) : [];
    const past = configuredPast.length > 0 ? configuredPast : await this.recentAlbumRecaps(user);

    return {
      festival: selected ? this.toInfo(selected) : null,
      claim,
      blessings,
      yearList,
      past,
    };
  }

  // ---------------- POST /festival/:id/claim ----------------
  async claim(id: string, dtoFestivalId: string, user: Actor, meta: RequestMeta) {
    if (dtoFestivalId !== id) {
      throw new DomainError('VALIDATION_FAILED', 'festivalId 与路径不一致', undefined, 422);
    }
    const festival = await this.findVisibleFestival(id);
    if (festival.status !== 'active') {
      throw new DomainError('FESTIVAL_NOT_ACTIVE', '该节日当前不可领取', undefined, 409);
    }

    const existing = await this.prisma.festivalClaim.findUnique({
      where: { festivalId_userId: { festivalId: id, userId: user.sub } },
    });
    if (existing) {
      throw new DomainError('FESTIVAL_ALREADY_CLAIMED', '你已领取过该节日福利', undefined, 409);
    }

    let claim;
    try {
      claim = await this.prisma.festivalClaim.create({
        data: { festivalId: id, userId: user.sub },
      });
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new DomainError('FESTIVAL_ALREADY_CLAIMED', '你已领取过该节日福利', undefined, 409);
      }
      throw error;
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'festival.claimed',
      targetType: 'festival',
      targetId: id,
      after: { claimId: claim.id, festivalId: id, userId: user.sub, claimedAt: claim.claimedAt.toISOString() },
      ...meta,
    });
    await this.outbox.publish(
      'festival.claimed',
      { festivalId: id, claimId: claim.id, userId: user.sub, claimedAt: claim.claimedAt.toISOString() },
      user.sub,
    );

    return {
      id: claim.id,
      festivalId: claim.festivalId,
      userId: claim.userId,
      claimedAt: claim.claimedAt.toISOString(),
      gift: festival.gift ?? '',
    };
  }

  // ---------------- GET /festival/:id/blessings ----------------
  async listBlessingsForFestival(
    user: Actor,
    id: string,
    query: { cursor?: string; limit?: string },
  ) {
    const festival = await this.findVisibleFestival(id);
    return this.listBlessings(user, festival, { cursor: query.cursor, limit: query.limit });
  }

  // ---------------- POST /festival/:id/blessings ----------------
  async createBlessing(id: string, dto: FestivalBlessingCreateDto, user: Actor, meta: RequestMeta) {
    const festival = await this.findVisibleFestival(id);
    if (festival.blessingReadOnly) {
      throw new DomainError('FESTIVAL_BLESSING_READONLY', '祝福墙暂时只读，仍可查看大家的祝福', undefined, 403);
    }
    if (festival.status !== 'active') {
      throw new DomainError('FESTIVAL_NOT_ACTIVE', '该节日已结束，不能再发布祝福', undefined, 409);
    }

    const text = (dto.text ?? '').trim();
    if (!text || text.length > BLESSING_MAX) {
      throw new DomainError('VALIDATION_FAILED', `祝福需为 1—${BLESSING_MAX} 字`, undefined, 422);
    }
    const paragraphs = text.split(/\n\s*\n/).filter((p) => p.trim().length > 0);
    if (paragraphs.length > 3) {
      throw new DomainError('VALIDATION_FAILED', '祝福最多 3 段', undefined, 422);
    }
    if (URL_PATTERN.test(text) || PHONE_PATTERN.test(text)) {
      throw new DomainError('VALIDATION_FAILED', '祝福中不能包含链接或手机号', undefined, 422);
    }

    const created = await this.prisma.festivalBlessing.create({
      data: { festivalId: id, userId: user.sub, text, status: 'published' },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'festival.blessing.created',
      targetType: 'festival_blessing',
      targetId: created.id,
      after: { blessingId: created.id, festivalId: id, authorId: user.sub, length: text.length },
      ...meta,
    });
    await this.outbox.publish(
      'festival.blessing.created',
      { blessingId: created.id, festivalId: id, authorId: user.sub, length: text.length },
      user.sub,
    );

    const authors = await this.directory.usersByIds([user.sub]);
    return this.toBlessing(created, authors, user);
  }

  // ---------------- DELETE /festival/blessings/:id ----------------
  async deleteBlessing(id: string, user: Actor, meta: RequestMeta) {
    const blessing = await this.prisma.festivalBlessing.findFirst({
      where: { id, deletedAt: null },
    });
    if (!blessing) {
      throw new DomainError('FESTIVAL_BLESSING_NOT_FOUND', '祝福不存在或已被删除', undefined, 404);
    }
    const canManage = user.permissions.includes('festival.manage');
    const canCreate = user.permissions.includes('festival.blessing.create');
    if (!canManage && !canCreate) {
      throw new DomainError('FORBIDDEN_ROLE', '没有删除祝福的权限', undefined, 403);
    }
    if (blessing.userId !== user.sub && !canManage) {
      throw new DomainError('FESTIVAL_BLESSING_NOT_OWNER', '只能删除本人发布的祝福', undefined, 403);
    }

    await this.prisma.festivalBlessing.update({
      where: { id },
      data: { deletedAt: new Date(), status: 'hidden' },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'festival.blessing.deleted',
      targetType: 'festival_blessing',
      targetId: id,
      before: { blessingId: id, festivalId: blessing.festivalId, authorId: blessing.userId },
      ...meta,
    });
    await this.outbox.publish(
      'festival.blessing.deleted',
      { blessingId: id, festivalId: blessing.festivalId, operatorId: user.sub },
      user.sub,
    );
  }

  // ---------------- PATCH /admin/festivals/:id ----------------
  async update(
    id: string,
    dto: FestivalUpdateDto,
    user: Actor,
    ifMatch: string | undefined,
    meta: RequestMeta,
  ) {
    const festival = await this.prisma.festival.findFirst({ where: { id, deletedAt: null } });
    if (!festival) {
      throw new DomainError('FESTIVAL_NOT_FOUND', '节日不存在或未发布', undefined, 404);
    }

    const currentEtag = this.etag(festival);
    if (ifMatch && ifMatch !== currentEtag) {
      throw new DomainError('CONFLICT_VERSION', '节日信息已被更新，请刷新后重试', undefined, 409);
    }

    if (dto.status === 'draft') {
      const claims = await this.prisma.festivalClaim.count({ where: { festivalId: id } });
      if (claims > 0) {
        throw new DomainError('CONFLICT_DUPLICATE', '已有领取记录，不能撤回为草稿，请改为只读', undefined, 409);
      }
    }

    const data: Prisma.FestivalUpdateInput = {};
    if (dto.status !== undefined) data.status = dto.status;
    if (dto.blessingReadOnly !== undefined) data.blessingReadOnly = dto.blessingReadOnly;
    if (dto.gift !== undefined) data.gift = dto.gift;
    if (dto.name !== undefined) data.name = dto.name;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.date !== undefined) {
      const date = new Date(`${dto.date}T00:00:00.000Z`);
      if (Number.isNaN(date.getTime())) {
        throw new DomainError('VALIDATION_FAILED', '日期格式应为 YYYY-MM-DD', undefined, 422);
      }
      data.date = date;
    }

    const before = {
      status: festival.status,
      blessingReadOnly: festival.blessingReadOnly,
      gift: festival.gift,
      name: festival.name,
      description: festival.description,
      date: this.toDateString(festival.date),
    };

    const updated = await this.prisma.festival.update({ where: { id }, data });

    await this.audit.record({
      actorId: user.sub,
      action: 'festival.updated',
      targetType: 'festival',
      targetId: id,
      before,
      after: {
        status: updated.status,
        blessingReadOnly: updated.blessingReadOnly,
        gift: updated.gift,
        name: updated.name,
        description: updated.description,
        date: this.toDateString(updated.date),
      },
      ...meta,
    });
    await this.outbox.publish(
      'festival.updated',
      { festivalId: id, changedFields: Object.keys(dto), before, after: { status: updated.status, blessingReadOnly: updated.blessingReadOnly } },
      user.sub,
    );

    return {
      id: updated.id,
      status: updated.status,
      blessingReadOnly: updated.blessingReadOnly,
      gift: updated.gift ?? '',
      updatedAt: updated.updatedAt.toISOString(),
      etag: this.etag(updated),
    };
  }

  // ---------------- internals ----------------
  private async listBlessings(
    user: Actor,
    festival: Festival,
    query: { cursor?: string; limit?: string | number },
  ) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<{ t?: string; id?: string }>(query.cursor);
    let createdAt: Date | undefined;
    if (cursor?.t) {
      createdAt = new Date(cursor.t);
      if (Number.isNaN(createdAt.getTime())) {
        throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
      }
    }

    const where: Prisma.FestivalBlessingWhereInput = {
      festivalId: festival.id,
      status: 'published',
      deletedAt: null,
      ...(cursor?.id && createdAt
        ? {
            OR: [
              { createdAt: { lt: createdAt } },
              { createdAt, id: { lt: cursor.id } },
            ],
          }
        : {}),
    };

    const rows = await this.prisma.festivalBlessing.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last ? encodeCursor({ t: last.createdAt.toISOString(), id: last.id }) : null;

    const authors = await this.directory.usersByIds(page.map((row) => row.userId));
    const total = cursor ? undefined : await this.prisma.festivalBlessing.count({
      where: { festivalId: festival.id, status: 'published', deletedAt: null },
    });

    return {
      items: page.map((row) => this.toBlessing(row, authors, user)),
      nextCursor,
      ...(total === undefined ? {} : { total }),
      readOnly: festival.blessingReadOnly || festival.status !== 'active',
    };
  }

  private toBlessing(
    row: { id: string; festivalId: string; userId: string; text: string; status: string; createdAt: Date },
    authors: Map<string, { name: string }>,
    user: Actor,
  ) {
    const author = authors.get(row.userId);
    return {
      id: row.id,
      festivalId: row.festivalId,
      author: {
        id: row.userId,
        displayName: author?.name ?? '同事',
        avatarUrl: null,
      },
      text: row.text,
      status: row.status,
      createdAt: row.createdAt.toISOString(),
      canDelete: row.userId === user.sub || user.permissions.includes('festival.manage'),
    };
  }

  private async claimStatus(festival: Festival, userId: string) {
    const claim = await this.prisma.festivalClaim.findUnique({
      where: { festivalId_userId: { festivalId: festival.id, userId } },
    });
    return {
      claimed: !!claim,
      claimedAt: claim?.claimedAt.toISOString() ?? null,
      canClaim: festival.status === 'active' && !claim,
    };
  }

  private async findVisibleFestival(id: string): Promise<Festival> {
    const festival = await this.prisma.festival.findFirst({
      where: { id, deletedAt: null, status: { not: 'draft' } },
    });
    if (!festival) {
      throw new DomainError('FESTIVAL_NOT_FOUND', '节日不存在或未发布', undefined, 404);
    }
    return festival;
  }

  private async pickCurrentFestival(): Promise<Festival | null> {
    const today = this.todayString();
    const upcoming = await this.prisma.festival.findFirst({
      where: { deletedAt: null, status: 'active', date: { gte: new Date(`${today}T00:00:00.000Z`) } },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    if (upcoming) return upcoming;
    return this.prisma.festival.findFirst({
      where: { deletedAt: null, status: 'active' },
      orderBy: [{ date: 'desc' }, { createdAt: 'desc' }],
    });
  }

  private async yearList(selected: Festival | null) {
    const year = selected?.date
      ? selected.date.getUTCFullYear()
      : Number(this.todayString().slice(0, 4));
    const start = new Date(`${year}-01-01T00:00:00.000Z`);
    const end = new Date(`${year}-12-31T23:59:59.999Z`);

    let rows = await this.prisma.festival.findMany({
      where: {
        deletedAt: null,
        status: { in: ['active', 'ended'] },
        date: { gte: start, lte: end },
      },
      orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
    });
    if (rows.length === 0 && !selected) {
      rows = await this.prisma.festival.findMany({
        where: { deletedAt: null, status: { in: ['active', 'ended'] } },
        orderBy: [{ date: 'asc' }, { createdAt: 'asc' }],
        take: 20,
      });
    }

    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      icon: row.icon ?? '',
      date: this.toDateString(row.date),
      status: row.status,
      daysLeft: this.daysLeft(row),
      isCurrent: selected?.id === row.id,
    }));
  }

  private toInfo(festival: Festival) {
    return {
      id: festival.id,
      name: festival.name,
      icon: festival.icon ?? '',
      date: this.toDateString(festival.date),
      description: festival.description ?? '',
      gift: festival.gift ?? '',
      status: festival.status,
      blessingReadOnly: festival.blessingReadOnly,
      daysLeft: this.daysLeft(festival),
    };
  }

  private toPast(festival: Festival) {
    const raw = festival.past;
    if (!Array.isArray(raw)) return [];
    return raw
      .map((item) => (item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : null))
      .filter((item): item is Record<string, unknown> => item !== null)
      .map((item) => ({
        id: String(item.id ?? ''),
        title: String(item.title ?? ''),
        type: String(item.type ?? 'album'),
        url: String(item.url ?? ''),
      }))
      .filter((item) => item.id && item.url)
      .slice(0, 3);
  }

  /** 往年回顾：默认取最近 3 个已结束活动的相册（含今年已结束），按活动日期倒序。 */
  private async recentAlbumRecaps(user: Actor) {
    if (!user.permissions.includes('albums.read')) return [];
    const today = this.todayString();
    const cutoff = new Date(`${today}T23:59:59.999Z`);
    const albums = await this.prisma.album.findMany({
      where: { deletedAt: null, date: { not: null, lte: cutoff } },
      orderBy: [{ date: 'desc' }, { id: 'desc' }],
      take: 3,
    });
    return albums.map((album) => ({
      id: album.id,
      title: album.title,
      type: 'album',
      url: `/albums/${album.id}`,
    }));
  }

  private daysLeft(festival: Festival): number | null {
    if (!festival.date || festival.status === 'ended') return null;
    const today = this.todayString();
    const target = this.toDateString(festival.date);
    const diff = Math.round(
      (Date.parse(`${target}T00:00:00.000Z`) - Date.parse(`${today}T00:00:00.000Z`)) / 86_400_000,
    );
    return diff < 0 ? null : diff;
  }

  private todayString(): string {
    return new Date(Date.now() + 8 * 3_600_000).toISOString().slice(0, 10);
  }

  private toDateString(date: Date | null): string {
    return date ? date.toISOString().slice(0, 10) : '';
  }

  private etag(festival: Festival): string {
    return `W/"festival-${festival.id}-${Math.floor(festival.updatedAt.getTime() / 1000)}"`;
  }
}
