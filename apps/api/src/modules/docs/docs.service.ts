import { Injectable } from '@nestjs/common';
import type { Permission } from '@bd/shared';
import type { Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  CreateDocDto,
  DocFeedbackDto,
  DocListQueryDto,
  DocManageQueryDto,
  DocVersionListQueryDto,
  ImportDocsDto,
  PublishDocDto,
  UpdateDocDto,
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

interface DocAuthor {
  id: string;
  name: string;
  dept: string;
  title: string | null;
  avatarUrl: string | null;
}

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function asJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}

/** body 既可能是 markdown 字符串，也可能是 { markdown | html } 富文本结构。 */
function bodyToText(body: unknown): string {
  if (typeof body === 'string') return body;
  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    for (const key of ['markdown', 'md', 'html', 'text']) {
      if (typeof record[key] === 'string') return record[key] as string;
    }
    try {
      return JSON.stringify(body);
    } catch {
      return '';
    }
  }
  return '';
}

function excerptOf(body: unknown, summary: string | null | undefined, max = 120): string {
  const source = summary && summary.trim() ? summary : bodyToText(body);
  const plain = source
    .replace(/<[^>]+>/g, ' ')
    .replace(/[#*_`>\-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return plain.length > max ? `${plain.slice(0, max)}…` : plain;
}

@Injectable()
export class DocsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // --------------------------------------------------------------------- list

  async listDocs(query: DocListQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const deptIds = await this.directory.deptScopeIds(user.sub);
    const canManage = this.canManage(user);

    const where: Prisma.DocWhereInput = {
      deletedAt: null,
      status: 'published',
      ...(query.category ? { category: query.category } : {}),
      ...(query.scope === 'mine' ? { authorId: user.sub } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { summary: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      AND: [this.visibilityWhere(user, deptIds, canManage)],
    };

    const orderBy = this.listOrder(query.sort);

    const [rows, total] = await Promise.all([
      this.prisma.doc.findMany({ where, orderBy, skip, take: limit + 1 }),
      this.prisma.doc.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const authors = await this.authorsFor(page.map((doc) => doc.authorId));
    const items = page.map((doc) => this.toSummary(doc, authors, user));

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async listForManage(query: DocManageQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const status = query.status ?? 'all';

    const where: Prisma.DocWhereInput = {
      deletedAt: null,
      ...(status === 'all' ? {} : { status }),
      ...(query.category ? { category: query.category } : {}),
      ...(query.mine ? { authorId: user.sub } : {}),
      ...(query.q
        ? {
            OR: [
              { title: { contains: query.q, mode: 'insensitive' } },
              { summary: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total, counts] = await Promise.all([
      this.prisma.doc.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.doc.count({ where }),
      this.statusCounts(),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const authors = await this.authorsFor(page.map((doc) => doc.authorId));
    const items = page.map((doc) => ({
      ...this.toSummary(doc, authors, user),
      status: doc.status,
      visibility: doc.visibility,
      departmentIds: doc.departmentIds,
      version: doc.version,
      publishedAt: iso(doc.publishedAt),
      updatedAt: doc.updatedAt.toISOString(),
    }));

    return {
      ...pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total),
      counts,
    };
  }

  async listCategories(user: JwtPayload) {
    const deptIds = await this.directory.deptScopeIds(user.sub);
    const canManage = this.canManage(user);
    const where: Prisma.DocWhereInput = {
      deletedAt: null,
      status: 'published',
      AND: [this.visibilityWhere(user, deptIds, canManage)],
    };

    const grouped = await this.prisma.doc.groupBy({
      by: ['category'],
      where,
      _count: { _all: true },
      orderBy: { category: 'asc' },
    });

    return {
      items: grouped.map((row) => ({ category: row.category, count: row._count._all })),
      total: grouped.reduce((sum, row) => sum + row._count._all, 0),
    };
  }

  // ------------------------------------------------------------------- detail

  async getDoc(id: string, user: JwtPayload) {
    const doc = await this.requireDoc(id);
    const deptIds = await this.directory.deptScopeIds(user.sub);
    const canManage = this.canManage(user);
    if (!this.canView(doc, user, deptIds, canManage)) {
      throw new DomainError('DOC_NOT_FOUND', '文档不存在或无权访问', undefined, 404);
    }

    const [authors, feedback, versionsCount] = await Promise.all([
      this.authorsFor([doc.authorId, doc.updatedBy].filter((v): v is string => Boolean(v))),
      this.feedbackState(doc.id, user.sub),
      this.prisma.docVersion.count({ where: { docId: doc.id } }),
    ]);

    const updated = await this.prisma.doc.update({
      where: { id: doc.id },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    });

    return {
      ...this.toSummary(doc, authors, user),
      body: doc.body,
      visibility: doc.visibility,
      departmentIds: doc.departmentIds,
      status: doc.status,
      version: doc.version,
      viewCount: updated.viewCount,
      publishedAt: iso(doc.publishedAt),
      updatedAt: doc.updatedAt.toISOString(),
      updatedBy: doc.updatedBy ? authors.get(doc.updatedBy) ?? null : null,
      feedback: {
        helpfulCount: feedback.helpfulCount,
        notHelpfulCount: feedback.notHelpfulCount,
        myHelpful: feedback.myHelpful,
      },
      versionsCount,
      canEdit: this.canEdit(doc, user),
      canDelete: this.can(user, 'docs.delete'),
      canPublish: this.can(user, 'docs.publish') && doc.status !== 'published',
      canArchive: this.can(user, 'docs.publish') && doc.status !== 'archived',
    };
  }

  async exportDoc(id: string, user: JwtPayload) {
    const doc = await this.getDoc(id, user);
    const content = bodyToText(doc.body);
    return {
      docId: doc.id,
      title: doc.title,
      format: 'md' as const,
      filename: `${this.safeFilename(doc.title)}.md`,
      contentType: 'text/markdown; charset=utf-8',
      content: `# ${doc.title}\n\n${content}`,
      exportedAt: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------- mutations

  async createDoc(dto: CreateDocDto, user: JwtPayload, meta: RequestMeta) {
    const doc = await this.prisma.$transaction(async (tx) => {
      const created = await tx.doc.create({
        data: {
          title: dto.title,
          category: dto.category,
          summary: dto.summary ?? null,
          body: asJson(dto.body),
          authorId: user.sub,
          visibility: dto.visibility ?? 'all',
          departmentIds: dto.departmentIds ?? [],
          status: 'draft',
          version: 1,
          updatedBy: user.sub,
        },
      });
      await tx.docVersion.create({
        data: {
          docId: created.id,
          version: 1,
          title: created.title,
          body: created.body as Prisma.InputJsonValue,
          createdBy: user.sub,
        },
      });
      return created;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.created',
      targetType: 'doc',
      targetId: doc.id,
      after: { title: doc.title, category: doc.category, status: doc.status },
      ...meta,
    });

    return this.getDoc(doc.id, user);
  }

  async updateDoc(id: string, dto: UpdateDocDto, user: JwtPayload, meta: RequestMeta) {
    const doc = await this.requireDoc(id);
    if (!this.canEdit(doc, user)) {
      throw new DomainError('FORBIDDEN_ROLE', '没有编辑该文档的权限', undefined, 403);
    }
    if (doc.status === 'archived') {
      throw new DomainError('DOC_NOT_EDITABLE', '已归档的文档不能编辑', undefined, 409);
    }

    const before = {
      title: doc.title,
      category: doc.category,
      summary: doc.summary,
      visibility: doc.visibility,
      departmentIds: doc.departmentIds,
    };

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.doc.update({
        where: { id: doc.id },
        data: {
          ...(dto.title !== undefined ? { title: dto.title } : {}),
          ...(dto.category !== undefined ? { category: dto.category } : {}),
          ...(dto.summary !== undefined ? { summary: dto.summary } : {}),
          ...(dto.body !== undefined ? { body: asJson(dto.body) } : {}),
          ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
          ...(dto.departmentIds !== undefined ? { departmentIds: dto.departmentIds } : {}),
          version: { increment: 1 },
          updatedBy: user.sub,
        },
      });
      await tx.docVersion.create({
        data: {
          docId: next.id,
          version: next.version,
          title: next.title,
          body: next.body as Prisma.InputJsonValue,
          createdBy: user.sub,
        },
      });
      return next;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.updated',
      targetType: 'doc',
      targetId: doc.id,
      before,
      after: {
        title: updated.title,
        category: updated.category,
        summary: updated.summary,
        visibility: updated.visibility,
        departmentIds: updated.departmentIds,
        version: updated.version,
      },
      ...meta,
    });
    await this.reindex(updated.id, updated.status === 'published' ? 'upsert' : 'delete', user.sub);

    return this.getDoc(doc.id, user);
  }

  async publishDoc(id: string, dto: PublishDocDto, user: JwtPayload, meta: RequestMeta) {
    const doc = await this.requireDoc(id);
    if (doc.status === 'published') {
      throw new DomainError('DOC_NOT_EDITABLE', '文档已发布', undefined, 409);
    }

    const updated = await this.prisma.doc.update({
      where: { id: doc.id },
      data: {
        status: 'published',
        publishedAt: new Date(),
        updatedBy: user.sub,
        ...(dto.visibility !== undefined ? { visibility: dto.visibility } : {}),
        ...(dto.departmentIds !== undefined ? { departmentIds: dto.departmentIds } : {}),
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.published',
      targetType: 'doc',
      targetId: doc.id,
      before: { status: doc.status },
      after: { status: updated.status, visibility: updated.visibility, note: dto.note ?? null },
      ...meta,
    });
    await this.reindex(updated.id, 'upsert', user.sub);
    await this.outbox.publish(
      'docs.updated',
      { docId: updated.id, authorId: updated.authorId, eventId: `doc:${updated.id}:${updated.version}` },
      user.sub,
    );

    return this.getDoc(doc.id, user);
  }

  async archiveDoc(id: string, dto: { reason?: string }, user: JwtPayload, meta: RequestMeta) {
    const doc = await this.requireDoc(id);
    if (doc.status === 'archived') {
      return this.getDoc(doc.id, user);
    }

    const updated = await this.prisma.doc.update({
      where: { id: doc.id },
      data: { status: 'archived', updatedBy: user.sub },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.archived',
      targetType: 'doc',
      targetId: doc.id,
      before: { status: doc.status },
      after: { status: updated.status, reason: dto.reason ?? null },
      ...meta,
    });
    await this.reindex(updated.id, 'delete', user.sub);

    return this.getDoc(doc.id, user);
  }

  async deleteDoc(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    const doc = await this.prisma.doc.findUnique({ where: { id } });
    if (!doc || doc.deletedAt) return; // 幂等：不存在/已删除均 204

    await this.prisma.doc.update({
      where: { id: doc.id },
      data: { deletedAt: new Date(), updatedBy: user.sub },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.deleted',
      targetType: 'doc',
      targetId: doc.id,
      before: { title: doc.title, status: doc.status, authorId: doc.authorId },
      ...meta,
    });
    await this.reindex(doc.id, 'delete', user.sub);
  }

  async submitFeedback(id: string, dto: DocFeedbackDto, user: JwtPayload, meta: RequestMeta) {
    const doc = await this.requireDoc(id);
    const deptIds = await this.directory.deptScopeIds(user.sub);
    if (!this.canView(doc, user, deptIds, this.canManage(user))) {
      throw new DomainError('DOC_NOT_FOUND', '文档不存在或无权访问', undefined, 404);
    }

    await this.prisma.docFeedback.upsert({
      where: { docId_userId: { docId: doc.id, userId: user.sub } },
      create: { docId: doc.id, userId: user.sub, helpful: dto.helpful },
      update: { helpful: dto.helpful },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.feedback.submitted',
      targetType: 'doc',
      targetId: doc.id,
      after: { helpful: dto.helpful },
      ...meta,
    });

    const feedback = await this.feedbackState(doc.id, user.sub);
    return {
      docId: doc.id,
      helpful: dto.helpful,
      helpfulCount: feedback.helpfulCount,
      notHelpfulCount: feedback.notHelpfulCount,
      myHelpful: feedback.myHelpful,
    };
  }

  // ----------------------------------------------------------------- versions

  async listVersions(id: string, query: DocVersionListQueryDto, user: JwtPayload) {
    const doc = await this.requireAccessible(id, user);
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where: Prisma.DocVersionWhereInput = { docId: doc.id };
    const [rows, total] = await Promise.all([
      this.prisma.docVersion.findMany({
        where,
        orderBy: [{ version: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.docVersion.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const authors = await this.authorsFor(
      page.map((v) => v.createdBy).filter((v): v is string => Boolean(v)),
    );
    const items = page.map((v) => ({
      docId: v.docId,
      version: v.version,
      title: v.title,
      createdBy: v.createdBy ? authors.get(v.createdBy) ?? null : null,
      createdAt: v.createdAt.toISOString(),
      current: v.version === doc.version,
    }));

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async getVersion(id: string, version: string | number, user: JwtPayload) {
    const doc = await this.requireAccessible(id, user);
    const num = Number(version);
    if (!Number.isInteger(num) || num <= 0) {
      throw new DomainError('DOC_VERSION_NOT_FOUND', '文档版本不存在', undefined, 404);
    }

    const row = await this.prisma.docVersion.findUnique({
      where: { docId_version: { docId: doc.id, version: num } },
    });
    if (!row) {
      throw new DomainError('DOC_VERSION_NOT_FOUND', '文档版本不存在', undefined, 404);
    }

    const authors = await this.authorsFor(row.createdBy ? [row.createdBy] : []);
    return {
      docId: row.docId,
      version: row.version,
      title: row.title,
      body: row.body,
      createdBy: row.createdBy ? authors.get(row.createdBy) ?? null : null,
      createdAt: row.createdAt.toISOString(),
      current: row.version === doc.version,
    };
  }

  async rollback(id: string, version: string | number, user: JwtPayload, meta: RequestMeta) {
    const doc = await this.requireDoc(id);
    if (!this.can(user, 'docs.publish') && doc.authorId !== user.sub) {
      throw new DomainError('FORBIDDEN_ROLE', '没有回滚该文档的权限', undefined, 403);
    }
    const num = Number(version);
    if (!Number.isInteger(num) || num <= 0) {
      throw new DomainError('DOC_VERSION_NOT_FOUND', '文档版本不存在', undefined, 404);
    }

    const source = await this.prisma.docVersion.findUnique({
      where: { docId_version: { docId: doc.id, version: num } },
    });
    if (!source) {
      throw new DomainError('DOC_VERSION_NOT_FOUND', '文档版本不存在', undefined, 404);
    }
    if (source.version === doc.version) {
      return this.getDoc(doc.id, user);
    }

    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.doc.update({
        where: { id: doc.id },
        data: {
          title: source.title,
          body: source.body as Prisma.InputJsonValue,
          version: { increment: 1 },
          updatedBy: user.sub,
        },
      });
      await tx.docVersion.create({
        data: {
          docId: next.id,
          version: next.version,
          title: next.title,
          body: next.body as Prisma.InputJsonValue,
          createdBy: user.sub,
        },
      });
      return next;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.version.rolled_back',
      targetType: 'doc',
      targetId: doc.id,
      before: { version: doc.version },
      after: { version: updated.version, sourceVersion: num },
      ...meta,
    });
    await this.reindex(updated.id, updated.status === 'published' ? 'upsert' : 'delete', user.sub);

    return this.getDoc(doc.id, user);
  }

  // ------------------------------------------------------------------- import

  async importDocs(dto: ImportDocsDto, user: JwtPayload, meta: RequestMeta) {
    const created: Array<{ id: string; title: string }> = [];
    const failed: Array<{ title: string; code: string; message: string }> = [];

    for (const item of dto.items) {
      try {
        const doc = await this.prisma.$transaction(async (tx) => {
          const row = await tx.doc.create({
            data: {
              title: item.title,
              category: item.category,
              summary: item.summary ?? null,
              body: asJson(item.body),
              authorId: user.sub,
              visibility: item.visibility ?? 'all',
              departmentIds: item.departmentIds ?? [],
              status: 'draft',
              version: 1,
              updatedBy: user.sub,
            },
          });
          await tx.docVersion.create({
            data: {
              docId: row.id,
              version: 1,
              title: row.title,
              body: row.body as Prisma.InputJsonValue,
              createdBy: user.sub,
            },
          });
          return row;
        });
        created.push({ id: doc.id, title: doc.title });
      } catch (error) {
        failed.push({
          title: item.title,
          code: 'DOC_IMPORT_FAILED',
          message: (error as Error).message,
        });
      }
    }

    if (created.length === 0) {
      throw new DomainError('DOC_IMPORT_FAILED', '导入失败，没有文档被创建', { failed }, 422);
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'docs.imported',
      targetType: 'doc',
      after: { created: created.length, failed: failed.length, ids: created.map((d) => d.id) },
      ...meta,
    });

    return { created: created.length, failed: failed.length, items: created, errors: failed };
  }

  // ------------------------------------------------------------------ helpers

  private async requireDoc(id: string) {
    const doc = await this.prisma.doc.findUnique({ where: { id } });
    if (!doc || doc.deletedAt) {
      throw new DomainError('DOC_NOT_FOUND', '文档不存在或已被删除', undefined, 404);
    }
    return doc;
  }

  private async requireAccessible(id: string, user: JwtPayload) {
    const doc = await this.requireDoc(id);
    const deptIds = await this.directory.deptScopeIds(user.sub);
    if (!this.canView(doc, user, deptIds, this.canManage(user))) {
      throw new DomainError('DOC_NOT_FOUND', '文档不存在或无权访问', undefined, 404);
    }
    return doc;
  }

  private canView(
    doc: { authorId: string; status: string; visibility: string; departmentIds: string[] },
    user: JwtPayload,
    deptIds: string[],
    canManage: boolean,
  ): boolean {
    if (doc.authorId === user.sub || canManage) return true;
    if (doc.status !== 'published') return false;
    if (doc.visibility === 'all') return true;
    if (doc.visibility === 'department') {
      return doc.departmentIds.some((dept) => deptIds.includes(dept));
    }
    return false; // admin 可见性仅管理角色可读
  }

  private canEdit(
    doc: { authorId: string },
    user: JwtPayload,
  ): boolean {
    return doc.authorId === user.sub || this.can(user, 'docs.update');
  }

  private canManage(user: JwtPayload): boolean {
    return this.can(user, 'docs.update') || this.can(user, 'docs.publish');
  }

  private can(user: JwtPayload, permission: Permission): boolean {
    return user.permissions?.includes(permission) ?? false;
  }

  private visibilityWhere(
    user: JwtPayload,
    deptIds: string[],
    canManage: boolean,
  ): Prisma.DocWhereInput {
    const clauses: Prisma.DocWhereInput[] = [{ visibility: 'all' }, { authorId: user.sub }];
    if (deptIds.length > 0) {
      clauses.push({ visibility: 'department', departmentIds: { hasSome: deptIds } });
    }
    if (canManage) {
      clauses.push({ visibility: 'admin' });
    }
    return { OR: clauses };
  }

  private listOrder(sort?: string): Prisma.DocOrderByWithRelationInput[] {
    switch (sort) {
      case 'popular':
        return [{ viewCount: 'desc' }, { updatedAt: 'desc' }, { id: 'desc' }];
      case 'title':
        return [{ title: 'asc' }, { id: 'asc' }];
      default:
        return [{ updatedAt: 'desc' }, { id: 'desc' }];
    }
  }

  private async statusCounts() {
    const [total, draft, published, archived] = await Promise.all([
      this.prisma.doc.count({ where: { deletedAt: null } }),
      this.prisma.doc.count({ where: { deletedAt: null, status: 'draft' } }),
      this.prisma.doc.count({ where: { deletedAt: null, status: 'published' } }),
      this.prisma.doc.count({ where: { deletedAt: null, status: 'archived' } }),
    ]);
    return { total, draft, published, archived };
  }

  private async feedbackState(docId: string, userId: string) {
    const [groups, mine] = await Promise.all([
      this.prisma.docFeedback.groupBy({
        by: ['helpful'],
        where: { docId },
        _count: { _all: true },
      }),
      this.prisma.docFeedback.findUnique({
        where: { docId_userId: { docId, userId } },
        select: { helpful: true },
      }),
    ]);
    const helpfulCount = groups.find((g) => g.helpful)?._count._all ?? 0;
    const notHelpfulCount = groups.find((g) => !g.helpful)?._count._all ?? 0;
    return { helpfulCount, notHelpfulCount, myHelpful: mine?.helpful ?? null };
  }

  private toSummary(
    doc: {
      id: string;
      title: string;
      category: string;
      summary: string | null;
      body: unknown;
      authorId: string;
      viewCount: number;
      createdAt: Date;
    },
    authors: Map<string, DocAuthor>,
    user: JwtPayload,
  ) {
    return {
      id: doc.id,
      title: doc.title,
      category: doc.category,
      summary: doc.summary,
      excerpt: excerptOf(doc.body, doc.summary),
      author:
        authors.get(doc.authorId) ?? {
          id: doc.authorId,
          name: '同事',
          dept: '',
          title: null,
          avatarUrl: null,
        },
      viewCount: doc.viewCount,
      createdAt: doc.createdAt.toISOString(),
      canEdit: doc.authorId === user.sub || this.can(user, 'docs.update'),
    };
  }

  private async authorsFor(ids: string[]): Promise<Map<string, DocAuthor>> {
    const map = new Map<string, DocAuthor>();
    const users = await this.directory.usersByIds(ids);
    for (const [id, summary] of users) {
      map.set(id, {
        id,
        name: summary.name,
        dept: summary.deptName ?? '',
        title: summary.title ?? null,
        avatarUrl: null,
      });
    }
    return map;
  }

  private safeFilename(title: string): string {
    const cleaned = title.replace(/[\\/:*?"<>|]+/g, '_').trim();
    return cleaned || 'document';
  }

  private async reindex(id: string, action: 'upsert' | 'delete', actorId: string) {
    await this.outbox.publish('search.reindex', { type: 'doc', action, id }, actorId);
  }
}
