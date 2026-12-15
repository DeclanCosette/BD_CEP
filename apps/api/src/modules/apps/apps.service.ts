import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { App as AppRow, AppGrant as AppGrantRow, Prisma } from '@prisma/client';
import type { AppStatus, Permission, Role } from '@bd/shared';
import type { JwtPayload } from '../../common/request-types';
import { DomainError, badRequest } from '../../common/errors';
import {
  decodeCursor,
  encodeCursor,
  pageResult,
  parseLimit,
} from '../../common/pagination';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import {
  type AppGrantDto,
  type CreateAppDto,
  type ListAppsQueryDto,
  type UpdateAppDto,
} from './dto';

/** `apps.permissions` 承载 schema 未覆盖的展示字段；旧数据可能是字符串数组授权。 */
interface AppExtra {
  slug?: string;
  iconUrl?: string | null;
  meta?: string | null;
  offlineNotice?: string | null;
  replacementAppId?: string | null;
  ownerId?: string | null;
  allowedOrigins?: string[];
}

interface GrantScope {
  type: 'all' | 'department' | 'role' | 'user' | 'user_group';
  id: string;
}

interface Viewer {
  userId: string;
  role: Role;
  deptScope: Set<string>;
}

export interface AppItemView {
  id: string;
  slug: string;
  name: string;
  type: string;
  description: string;
  status: AppStatus;
  mountType: string;
  iconUrl: string | null;
  meta: string;
  entryUrl: string | null;
  canEnter: boolean;
  offlineNotice: string | null;
}

export interface AppDetailView extends AppItemView {
  sort: number;
  replacementAppId: string | null;
  owner: { id: string; displayName: string } | null;
  grants?: Array<{ id: string; scopeType: string; scopeId: string }>;
  createdAt: string;
  updatedAt: string;
  etag: string;
}

export interface AppAdminView extends AppItemView {
  sort: number;
  replacementAppId: string | null;
  grants: Array<{ id: string; scopeType: string; scopeId: string }>;
  owner: { id: string; displayName: string } | null;
  createdAt: string;
  updatedAt: string;
  etag: string;
}

const STATUS_RANK: Record<string, number> = { mounted: 0, available: 1, planned: 2, offline: 3 };
const MOUNT_TYPES = new Set(['internal', 'iframe', 'external']);
const SCOPE_TYPES = new Set(['all', 'department', 'role', 'user', 'user_group']);

@Injectable()
export class AppsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------- 用户端 ----------------

  async list(user: JwtPayload, query: ListAppsQueryDto) {
    const viewer = await this.viewer(user);
    const limit = parseLimit(query.limit, 20, 100);
    const typeFilter = query.type?.trim() || null;

    const apps = await this.prisma.app.findMany({ where: { status: 'mounted' } });
    const grantRows = await this.grantsFor(apps.map((a) => a.id));
    const grantsByApp = groupGrants(grantRows);

    const visible = apps.filter((app) =>
      this.canEnter(app, grantsByApp.get(app.id) ?? [], viewer),
    );

    const types = [...new Set(visible.map((app) => app.type))].sort((a, b) => a.localeCompare(b, 'zh-CN'));

    const filtered = typeFilter ? visible.filter((app) => app.type === typeFilter) : visible;
    filtered.sort(compareVisible);

    const offset = decodeOffset(query.cursor);
    const page = filtered.slice(offset, offset + limit);
    const nextCursor = offset + limit < filtered.length ? encodeCursor({ o: offset + limit }) : null;

    const items = page.map((app) => this.toItem(app, grantsByApp.get(app.id) ?? [], viewer));
    return {
      ...pageResult(items, nextCursor, offset === 0 ? filtered.length : undefined),
      mountedCount: visible.length,
      types,
    };
  }

  async detail(user: JwtPayload, id: string): Promise<AppDetailView> {
    const app = await this.prisma.app.findUnique({ where: { id } });
    if (!app) notFoundApp();

    const grants = await this.prisma.appGrant.findMany({ where: { appId: id } });
    const viewer = await this.viewer(user);
    if (!this.canEnter(app, grants, viewer)) notFoundApp();

    const manage = user.permissions?.includes('apps.manage' as Permission) ?? false;
    const extra = parseExtra(app.permissions);
    const item = this.toItem(app, grants, viewer);
    const owner = extra.ownerId ? await this.directory.userSummary(extra.ownerId) : null;

    return {
      ...item,
      sort: app.sort,
      offlineNotice: extra.offlineNotice ?? null,
      replacementAppId: extra.replacementAppId ?? null,
      owner: owner ? { id: owner.id, displayName: owner.name } : null,
      grants: manage ? grants.map(toGrantView) : undefined,
      createdAt: app.createdAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
      etag: etagFor(app),
    };
  }

  /** 跳转信息：仅返回当前用户可进入的入口与挂载方式。 */
  async entry(user: JwtPayload, id: string) {
    const app = await this.prisma.app.findUnique({ where: { id } });
    if (!app) notFoundApp();

    const grants = await this.prisma.appGrant.findMany({ where: { appId: id } });
    const viewer = await this.viewer(user);
    if (!this.canEnter(app, grants, viewer)) notFoundApp();

    const extra = parseExtra(app.permissions);
    return {
      id: app.id,
      slug: extra.slug ?? `app-${app.id.slice(0, 8)}`,
      status: app.status as AppStatus,
      mountType: MOUNT_TYPES.has(app.mountType ?? '') ? (app.mountType as string) : 'internal',
      entryUrl: app.url,
      canEnter: true,
    };
  }

  // ---------------- 管理端 ----------------

  async adminList(query: { cursor?: string; limit?: number }) {
    const limit = parseLimit(query.limit, 20, 100);
    const apps = await this.prisma.app.findMany();
    apps.sort((a, b) => {
      const rank = (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9);
      if (rank !== 0) return rank;
      if (a.sort !== b.sort) return a.sort - b.sort;
      const created = b.createdAt.getTime() - a.createdAt.getTime();
      if (created !== 0) return created;
      return b.id.localeCompare(a.id);
    });
    const grantRows = await this.grantsFor(apps.map((a) => a.id));
    const grantsByApp = groupGrants(grantRows);

    const offset = decodeOffset(query.cursor);
    const page = apps.slice(offset, offset + limit);
    const nextCursor = offset + limit < apps.length ? encodeCursor({ o: offset + limit }) : null;

    const ownerIds = page
      .map((app) => parseExtra(app.permissions).ownerId)
      .filter((v): v is string => !!v);
    const owners = await this.directory.usersByIds(ownerIds);

    const items: AppAdminView[] = page.map((app) => {
      const extra = parseExtra(app.permissions);
      const owner = extra.ownerId ? owners.get(extra.ownerId) ?? null : null;
      return this.toAdmin(app, grantsByApp.get(app.id) ?? [], owner ? { id: owner.id, displayName: owner.name } : null);
    });

    return pageResult(items, nextCursor, offset === 0 ? apps.length : undefined);
  }

  async grantOptions() {
    const departments = await this.prisma.department.findMany({
      orderBy: [{ sort: 'asc' }, { name: 'asc' }],
      select: { id: true, name: true },
    });
    return {
      roles: [
        { value: 'employee', label: '员工' },
        { value: 'reviewer', label: '审核员' },
        { value: 'admin', label: '管理员' },
        { value: 'ceo', label: 'CEO' },
      ],
      departments,
      scopeTypes: [
        { value: 'all', label: '全员' },
        { value: 'department', label: '部门' },
        { value: 'role', label: '角色' },
        { value: 'user', label: '指定用户' },
      ],
    };
  }

  async create(user: JwtPayload, dto: CreateAppDto, meta: { ip?: string; ua?: string; requestId?: string }) {
    const mountType = dto.mountType ?? 'internal';
    assertMountType(mountType);
    validateEntry(mountType, dto.entryUrl ?? null, dto.status === 'mounted');

    const grants = normalizeGrants(dto.grants);
    const slug = dto.slug.trim();
    await this.assertSlugAvailable(slug);

    const extra: AppExtra = {
      slug,
      iconUrl: dto.iconUrl ?? null,
      meta: dto.meta ?? null,
      offlineNotice: dto.offlineNotice ?? null,
      replacementAppId: dto.replacementAppId ?? null,
      ownerId: user.sub,
      allowedOrigins: deriveOrigins(mountType, dto.entryUrl ?? null),
    };

    const id = randomUUID();
    const app = await this.prisma.app.create({
      data: {
        id,
        name: dto.name,
        type: dto.type,
        description: dto.description,
        status: dto.status,
        url: dto.entryUrl ?? null,
        mountType,
        sort: dto.sort ?? 0,
        permissions: jsonExtra(extra),
      },
    });

    await this.prisma.appGrant.createMany({
      data: grants.map((g) => ({
        id: randomUUID(),
        appId: id,
        scopeType: g.scopeType,
        scopeId: g.scopeId,
      })),
    });

    const grantRows = await this.prisma.appGrant.findMany({ where: { appId: id } });
    const owner = await this.directory.userSummary(user.sub);
    const view = this.toAdmin(
      app,
      grantRows,
      owner ? { id: owner.id, displayName: owner.name } : { id: user.sub, displayName: user.sub },
    );

    await this.audit.record({
      actorId: user.sub,
      action: 'app.created',
      targetType: 'app',
      targetId: id,
      after: { id, slug, status: app.status, name: app.name, grants: grants.length },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish('app.created', { appId: id, slug, status: app.status, actorId: user.sub }, user.sub);

    return view;
  }

  async update(
    user: JwtPayload,
    id: string,
    dto: UpdateAppDto,
    meta: { ip?: string; ua?: string; requestId?: string },
    ifMatch?: string,
  ) {
    const existing = await this.prisma.app.findUnique({ where: { id } });
    if (!existing) notFoundApp();
    assertVersion(ifMatch, existing);

    const extra = parseExtra(existing.permissions);
    const nextMountType = dto.mountType ?? existing.mountType ?? 'internal';
    assertMountType(nextMountType);

    const nextStatus = dto.status ?? (existing.status as AppStatus);
    const nextEntry = dto.entryUrl !== undefined ? dto.entryUrl : existing.url;
    validateEntry(nextMountType, nextEntry ?? null, nextStatus === 'mounted');

    if (dto.slug && extra.slug && dto.slug !== extra.slug) {
      badRequest('slug 创建后不可修改');
    }
    if (dto.slug && !extra.slug) {
      await this.assertSlugAvailable(dto.slug);
    }

    if (dto.replacementAppId) {
      const replacement = await this.prisma.app.findUnique({ where: { id: dto.replacementAppId } });
      if (!replacement) badRequest('替代应用不存在');
    }

    const nextExtra: AppExtra = {
      ...extra,
      slug: extra.slug ?? dto.slug,
      iconUrl: dto.iconUrl !== undefined ? dto.iconUrl : extra.iconUrl,
      meta: dto.meta !== undefined ? dto.meta : extra.meta,
      offlineNotice: dto.offlineNotice !== undefined ? dto.offlineNotice : extra.offlineNotice,
      replacementAppId: dto.replacementAppId !== undefined ? dto.replacementAppId : extra.replacementAppId,
      allowedOrigins: deriveOrigins(nextMountType, nextEntry ?? null),
    };

    const app = await this.prisma.app.update({
      where: { id },
      data: {
        name: dto.name ?? existing.name,
        type: dto.type ?? existing.type,
        description: dto.description ?? existing.description,
        status: nextStatus,
        url: nextEntry ?? null,
        mountType: nextMountType,
        sort: dto.sort ?? existing.sort,
        permissions: jsonExtra(nextExtra),
      },
    });

    if (dto.grants) {
      const grants = normalizeGrants(dto.grants);
      await this.prisma.$transaction([
        this.prisma.appGrant.deleteMany({ where: { appId: id } }),
        this.prisma.appGrant.createMany({
          data: grants.map((g) => ({
            id: randomUUID(),
            appId: id,
            scopeType: g.scopeType,
            scopeId: g.scopeId,
          })),
        }),
      ]);
    }

    const grantRows = await this.prisma.appGrant.findMany({ where: { appId: id } });
    const owner = nextExtra.ownerId ? await this.directory.userSummary(nextExtra.ownerId) : null;
    const view = this.toAdmin(
      app,
      grantRows,
      owner ? { id: owner.id, displayName: owner.name } : null,
    );

    await this.audit.record({
      actorId: user.sub,
      action: 'app.updated',
      targetType: 'app',
      targetId: id,
      before: snapshot(existing),
      after: snapshot(app),
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    await this.outbox.publish(
      'app.updated',
      { appId: id, status: app.status, changedFields: Object.keys(dto), actorId: user.sub },
      user.sub,
    );

    return view;
  }

  // ---------------- 内部 ----------------

  private async viewer(user: JwtPayload): Promise<Viewer> {
    const deptScope = await this.directory.deptScopeIds(user.sub);
    return { userId: user.sub, role: user.role, deptScope: new Set(deptScope) };
  }

  private async grantsFor(appIds: string[]): Promise<AppGrantRow[]> {
    if (appIds.length === 0) return [];
    return this.prisma.appGrant.findMany({ where: { appId: { in: appIds } } });
  }

  /** 员工端可进入：已搭载 + 授权通过 + 入口 URL 有效。 */
  private canEnter(app: AppRow, grants: AppGrantRow[], viewer: Viewer): boolean {
    return app.status === 'mounted' && this.isAuthorized(app, grants, viewer) && !!app.url;
  }

  /** 授权判断：授权记录优先；无记录时兼容 `apps.permissions` 旧字符串数组；都无则全员。 */
  private isAuthorized(app: AppRow, grants: AppGrantRow[], viewer: Viewer): boolean {
    const scopes: GrantScope[] = grants.map((g) => ({
      type: (SCOPE_TYPES.has(g.scopeType) ? g.scopeType : 'all') as GrantScope['type'],
      id: g.scopeId,
    }));
    const legacy = parseLegacyScopes(app.permissions);

    // 无任何授权配置 = 全员可见；有配置但无一条命中 = 不可见。
    if (scopes.length === 0 && !legacy.present) return true;
    return [...scopes, ...legacy.scopes].some((scope) => matchScope(scope, viewer));
  }

  private toItem(app: AppRow, grants: AppGrantRow[], viewer: Viewer): AppItemView {
    const extra = parseExtra(app.permissions);
    const authorized = app.status === 'mounted' ? this.isAuthorized(app, grants, viewer) : true;
    const entryUrl = app.status === 'mounted' ? app.url ?? null : null;
    return {
      id: app.id,
      slug: extra.slug ?? `app-${app.id.slice(0, 8)}`,
      name: app.name,
      type: app.type,
      description: app.description ?? '',
      status: app.status as AppStatus,
      mountType: MOUNT_TYPES.has(app.mountType ?? '') ? (app.mountType as string) : 'internal',
      iconUrl: extra.iconUrl ?? null,
      meta: extra.meta ?? '',
      entryUrl,
      canEnter: app.status === 'mounted' && authorized && !!entryUrl,
      offlineNotice: extra.offlineNotice ?? null,
    };
  }

  private toAdmin(
    app: AppRow,
    grants: AppGrantRow[],
    owner: { id: string; displayName: string } | null,
  ): AppAdminView {
    const extra = parseExtra(app.permissions);
    const item = this.toItem(app, grants, { userId: '', role: 'employee', deptScope: new Set() });
    return {
      ...item,
      entryUrl: app.url ?? null,
      canEnter: app.status === 'mounted' && !!app.url,
      sort: app.sort,
      replacementAppId: extra.replacementAppId ?? null,
      grants: grants.map(toGrantView),
      owner,
      createdAt: app.createdAt.toISOString(),
      updatedAt: app.updatedAt.toISOString(),
      etag: etagFor(app),
    };
  }

  private async assertSlugAvailable(slug: string): Promise<void> {
    const apps = await this.prisma.app.findMany({ select: { id: true, permissions: true } });
    const exists = apps.some((app) => parseExtra(app.permissions).slug === slug);
    if (exists) throw new DomainError('CONFLICT_DUPLICATE', '该 slug 已被使用', { slug }, 409);
  }
}

// ---------------- 纯函数 ----------------

function notFoundApp(): never {
  throw new DomainError('APP_NOT_FOUND', '应用不存在或已下线', undefined, 404);
}

function decodeOffset(cursor?: string): number {
  if (!cursor) return 0;
  const payload = decodeCursor<{ o?: unknown }>(cursor);
  const offset = Number(payload?.o);
  if (!Number.isInteger(offset) || offset < 0) {
    throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
  }
  return offset;
}

/** Prisma JSON 不接受 undefined，写入前统一剔除。 */
function jsonExtra(extra: AppExtra): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(extra)) as Prisma.InputJsonValue;
}

function parseExtra(value: Prisma.JsonValue | null | undefined): AppExtra {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const raw = value as Record<string, unknown>;
  return {
    slug: typeof raw.slug === 'string' ? raw.slug : undefined,
    iconUrl: typeof raw.iconUrl === 'string' ? raw.iconUrl : null,
    meta: typeof raw.meta === 'string' ? raw.meta : null,
    offlineNotice: typeof raw.offlineNotice === 'string' ? raw.offlineNotice : null,
    replacementAppId: typeof raw.replacementAppId === 'string' ? raw.replacementAppId : null,
    ownerId: typeof raw.ownerId === 'string' ? raw.ownerId : null,
    allowedOrigins: Array.isArray(raw.allowedOrigins)
      ? raw.allowedOrigins.filter((v): v is string => typeof v === 'string')
      : undefined,
  };
}

/** 兼容早期把 `permissions` 当授权数组写入的数据（字符串或对象）。 */
function parseLegacyScopes(value: Prisma.JsonValue | null | undefined): {
  present: boolean;
  scopes: GrantScope[];
} {
  if (!Array.isArray(value) || value.length === 0) return { present: false, scopes: [] };
  const scopes: GrantScope[] = [];
  for (const entry of value) {
    if (typeof entry === 'string') {
      const token = entry.trim();
      if (!token) continue;
      if (token === 'all' || token === '*') scopes.push({ type: 'all', id: '*' });
      else if (token.startsWith('department:') || token.startsWith('dept:')) {
        scopes.push({ type: 'department', id: token.split(':')[1] ?? '' });
      } else if (token.startsWith('role:')) {
        scopes.push({ type: 'role', id: token.slice(5) });
      } else if (token.startsWith('user:')) {
        scopes.push({ type: 'user', id: token.slice(5) });
      } else if (token === 'employee' || token === 'reviewer' || token === 'admin' || token === 'ceo') {
        scopes.push({ type: 'role', id: token });
      }
      continue;
    }
    if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
      const raw = entry as Record<string, unknown>;
      const type = (raw.scopeType ?? raw.grantType ?? raw.type) as string | undefined;
      const id = (raw.scopeId ?? raw.grantValue ?? raw.value ?? raw.id) as string | undefined;
      if (type && SCOPE_TYPES.has(type)) {
        scopes.push({ type: type as GrantScope['type'], id: type === 'all' ? '*' : id ?? '' });
      }
    }
  }
  return { present: scopes.length > 0, scopes };
}

function matchScope(scope: GrantScope, viewer: Viewer): boolean {
  switch (scope.type) {
    case 'all':
      return true;
    case 'department':
      return viewer.deptScope.has(scope.id);
    case 'role':
      return viewer.role === scope.id;
    case 'user':
      return viewer.userId === scope.id;
    case 'user_group':
      return false;
    default:
      return false;
  }
}

function groupGrants(rows: AppGrantRow[]): Map<string, AppGrantRow[]> {
  const map = new Map<string, AppGrantRow[]>();
  for (const row of rows) {
    const list = map.get(row.appId) ?? [];
    list.push(row);
    map.set(row.appId, list);
  }
  return map;
}

function compareVisible(a: AppRow, b: AppRow): number {
  const rank = (STATUS_RANK[a.status] ?? 9) - (STATUS_RANK[b.status] ?? 9);
  if (rank !== 0) return rank;
  if (a.sort !== b.sort) return a.sort - b.sort;
  const created = b.createdAt.getTime() - a.createdAt.getTime();
  if (created !== 0) return created;
  return b.id.localeCompare(a.id);
}

function normalizeGrants(input?: AppGrantDto[]): Array<{ scopeType: string; scopeId: string }> {
  const raw = (input ?? []).map((g) => {
    const scopeType = g.scopeType ?? g.grantType ?? 'all';
    const scopeId = g.scopeId ?? g.grantValue ?? '';
    return { scopeType, scopeId: scopeType === 'all' ? scopeId || '*' : scopeId };
  });

  if (raw.length === 0) return [{ scopeType: 'all', scopeId: '*' }];

  const all = raw.filter((g) => g.scopeType === 'all');
  if (all.length > 0 && raw.length > 1) {
    throw new DomainError('VALIDATION_FAILED', '全员授权只能单独一条', undefined, 422);
  }
  for (const grant of raw) {
    if (!SCOPE_TYPES.has(grant.scopeType)) {
      throw new DomainError('VALIDATION_FAILED', '授权范围类型不合法', { scopeType: grant.scopeType }, 422);
    }
    if (grant.scopeType !== 'all' && !grant.scopeId) {
      throw new DomainError('VALIDATION_FAILED', '请填写授权对象', { scopeType: grant.scopeType }, 422);
    }
  }
  const seen = new Set<string>();
  for (const grant of raw) {
    const key = `${grant.scopeType}:${grant.scopeId}`;
    if (seen.has(key)) {
      throw new DomainError('VALIDATION_FAILED', '授权对象重复', { key }, 422);
    }
    seen.add(key);
  }
  return raw;
}

function assertMountType(mountType: string): void {
  if (!MOUNT_TYPES.has(mountType)) {
    throw new DomainError('VALIDATION_FAILED', '挂载方式不合法', { mountType }, 422);
  }
}

function validateEntry(mountType: string, entryUrl: string | null, required: boolean): void {
  if (required && !entryUrl) {
    throw new DomainError('VALIDATION_FAILED', '已搭载应用必须填写入口地址', undefined, 422);
  }
  if (!entryUrl) return;
  const isInternal = entryUrl.startsWith('/') && !entryUrl.startsWith('//');
  const isHttps = /^https:\/\//i.test(entryUrl);
  if (!isInternal && !isHttps) {
    throw new DomainError('VALIDATION_FAILED', '入口地址必须是站内路径或 HTTPS 链接', { entryUrl }, 422);
  }
  if (mountType === 'iframe' && !isHttps) {
    throw new DomainError('VALIDATION_FAILED', 'iframe 应用必须使用 HTTPS 入口', { entryUrl }, 422);
  }
  if (mountType === 'external' && !isHttps) {
    throw new DomainError('VALIDATION_FAILED', '外链应用必须使用 HTTPS 入口', { entryUrl }, 422);
  }
}

function deriveOrigins(mountType: string, entryUrl: string | null): string[] | undefined {
  if (mountType !== 'iframe' || !entryUrl) return undefined;
  try {
    return [new URL(entryUrl).origin];
  } catch {
    return undefined;
  }
}

function toGrantView(grant: AppGrantRow) {
  return { id: grant.id, scopeType: grant.scopeType, scopeId: grant.scopeId };
}

function etagFor(app: AppRow): string {
  return `W/"app-${app.id}-${Math.floor(app.updatedAt.getTime() / 1000)}"`;
}

function assertVersion(ifMatch: string | undefined, app: AppRow): void {
  if (!ifMatch) return;
  const expected = etagFor(app);
  if (ifMatch.trim() !== expected) {
    throw new DomainError('CONFLICT_VERSION', '应用已被其他人修改，请刷新后重试', undefined, 409);
  }
}

function snapshot(app: AppRow): Record<string, unknown> {
  return {
    id: app.id,
    name: app.name,
    type: app.type,
    status: app.status,
    url: app.url,
    mountType: app.mountType,
    sort: app.sort,
  };
}
