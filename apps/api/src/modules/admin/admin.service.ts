import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { permissionsForRole, type Permission, type Role } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  AuditLogQueryDto,
  ChangeMemberStatusDto,
  ChangeRoleDto,
  MemberListQueryDto,
  UpdateSettingDto,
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

interface SettingRowLike {
  key: string;
  value: unknown;
  version: number;
  updatedBy: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const ADMIN_ROLES: Role[] = ['employee', 'reviewer', 'admin', 'ceo'];
const ROLE_NAMES: Record<string, string> = {
  employee: '员工',
  reviewer: '审核员',
  admin: '管理员',
  ceo: 'CEO',
};
const SETTING_ALIASES: Record<string, string> = {
  home: 'home.config',
  care: 'care.config',
  honor: 'honor.config',
  review: 'review.config',
  ai: 'ai.config',
};
const SETTING_KEYS = new Set([
  'home.config',
  'home.block.ai.enabled',
  'news.push.enabled',
  'news.share.external',
  'search.hot',
  'community.manifest',
  'care.config',
  'care.anniversaryPopup',
  'care.blessingWall',
  'care.overtimeCareEnabled',
  'honor.config',
  'honor.votingEnabled',
  'review.config',
  'review.preScreen',
  'review.slaHours',
  'review.reminderEnabled',
  'review.rejectReasonMinLength',
  'ai.config',
]);
const SENSITIVE_FIELDS: Record<string, string[]> = {
  'home.config': ['notice'],
  'care.config': ['anniversaryPopup', 'blessingWall', 'overtimeCareEnabled'],
  'honor.config': ['votingEnabled'],
  'review.config': ['preScreen', 'slaHours'],
  'care.anniversaryPopup': ['value'],
  'care.blessingWall': ['value'],
  'care.overtimeCareEnabled': ['value'],
  'honor.votingEnabled': ['value'],
  'review.preScreen': ['value'],
  'review.slaHours': ['value'],
};
const KEY_LABELS: Record<string, string> = {
  'home.config': '首页运营配置',
  'home.block.ai.enabled': '首页 AI 开关',
  'search.hot': '搜索热词',
  'care.config': '关怀运营配置',
  'honor.config': '荣誉运营配置',
  'review.config': '审核策略配置',
  'ai.config': 'AI 助手配置',
  'news.push.enabled': '新闻推送开关',
  'news.share.external': '新闻外部分享开关',
  'community.manifest': '社区信息',
};
const TARGET_LABELS: Record<string, string> = {
  user: '成员',
  setting: '运营配置',
  forum_post: '论坛帖子',
  qa_question: '问答',
  kbar_post: 'K 吧动态',
  kbar_apply: '开吧申请',
  news: '新闻',
  card_theme: '点赞卡主题',
};
const ROLE_MATRIX = [
  { capability: '浏览与发帖', employee: true, reviewer: true, admin: true, ceo: true },
  { capability: '点赞卡 / 投票 / 报名', employee: true, reviewer: true, admin: true, ceo: true },
  { capability: '进入后台审核队列', employee: false, reviewer: true, admin: true, ceo: true },
  { capability: '通过/驳回内容', employee: false, reviewer: true, admin: true, ceo: true },
  { capability: '首页/关怀/荣誉配置', employee: false, reviewer: false, admin: true, ceo: false },
  { capability: '成员与角色管理', employee: false, reviewer: false, admin: true, ceo: false },
  { capability: '审计日志', employee: false, reviewer: true, admin: true, ceo: true },
  { capability: '回复/修改「雷总在线」留言', employee: false, reviewer: false, admin: false, ceo: true },
  { capability: '隐藏/恢复「雷总在线」留言', employee: false, reviewer: false, admin: true, ceo: true },
  { capability: '清空操作日志', employee: false, reviewer: false, admin: false, ceo: false },
];

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function boolOf(source: unknown, key: string, fallback: boolean): boolean {
  return isRecord(source) && typeof source[key] === 'boolean' ? (source[key] as boolean) : fallback;
}

function intOf(source: unknown, key: string, fallback: number): number {
  return isRecord(source) && typeof source[key] === 'number' ? (source[key] as number) : fallback;
}

function diffValues(
  before: unknown,
  after: unknown,
): Array<{ field: string; before: unknown; after: unknown }> {
  if (!isRecord(before) || !isRecord(after)) {
    return JSON.stringify(before) === JSON.stringify(after)
      ? []
      : [{ field: 'value', before: before ?? null, after: after ?? null }];
  }
  const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
  const diff: Array<{ field: string; before: unknown; after: unknown }> = [];
  for (const field of keys) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
      diff.push({ field, before: before[field] ?? null, after: after[field] ?? null });
    }
  }
  return diff;
}

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ------------------------------------------------------------------ settings

  listSettingKeys() {
    return {
      items: [...SETTING_KEYS].sort().map((key) => ({
        key,
        label: KEY_LABELS[key] ?? key,
        sensitiveFields: SENSITIVE_FIELDS[key] ?? [],
      })),
    };
  }

  async getSetting(rawKey: string) {
    const key = this.resolveSettingKey(rawKey);
    const row = await this.prisma.adminSetting.findUnique({ where: { key } });
    if (!row) {
      // 未落库的合法 key 返回默认空值，不创建记录（12 §5.2）。
      return {
        key,
        version: 0,
        status: 'published' as const,
        value: null,
        updatedBy: null,
        updatedAt: null,
        publishedAt: null,
        sensitiveFields: SENSITIVE_FIELDS[key] ?? [],
        draft: null,
        ...(key === 'care.config' ? { careStats: await this.careStats() } : {}),
      };
    }
    const actor = row.updatedBy ? await this.directory.userSummary(row.updatedBy) : null;
    return {
      ...this.settingView(key, row, actor ? { id: actor.id, name: actor.name } : null),
      ...(key === 'care.config' ? { careStats: await this.careStats() } : {}),
    };
  }

  /** 关怀配置页只读统计：本月各类型领取数（12 §7.3、§2.9.5）。 */
  private async careStats(): Promise<{ dinner: number; taxi: number; night: number }> {
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    const nextKey = `${nextMonth.getFullYear()}-${String(nextMonth.getMonth() + 1).padStart(2, '0')}`;
    const packages = await this.prisma.carePackage.findMany({
      where: { type: { in: ['dinner', 'taxi', 'night_snack'] } },
      select: { id: true, type: true },
    });
    const typeByPackage = new Map(packages.map((p) => [p.id, p.type]));
    const grouped = await this.prisma.careClaim.groupBy({
      by: ['packageId'],
      where: { date: { gte: `${monthKey}-01`, lt: `${nextKey}-01` } },
      _count: { _all: true },
    });
    const stats = { dinner: 0, taxi: 0, night: 0 };
    for (const row of grouped) {
      const type = typeByPackage.get(row.packageId);
      if (type === 'dinner') stats.dinner += row._count._all;
      else if (type === 'taxi') stats.taxi += row._count._all;
      else if (type === 'night_snack') stats.night += row._count._all;
    }
    return stats;
  }

  async updateSetting(rawKey: string, dto: UpdateSettingDto, user: JwtPayload, meta: RequestMeta) {
    const key = this.resolveSettingKey(rawKey);
    this.assertAreaWrite(key, user);
    if (dto.value === null || dto.value === undefined) {
      throw new DomainError('ADMIN_SETTING_VALIDATION', '配置值不能为空', undefined, 422);
    }
    const current = await this.prisma.adminSetting.findUnique({ where: { key } });
    if (dto.baseVersion !== undefined) {
      const currentVersion = current?.version ?? 0;
      if (dto.baseVersion !== currentVersion) {
        throw new DomainError(
          'ADMIN_SETTING_VERSION_CONFLICT',
          '配置版本已过期，请刷新后重试',
          { expected: dto.baseVersion, actual: currentVersion },
          409,
        );
      }
    }

    const nextVersion = (current?.version ?? 0) + 1;
    const before = current ? (current.value as unknown) : null;
    const value = dto.value as Prisma.InputJsonValue;

    const mirrorPreScreen =
      key === 'review.config' && isRecord(dto.value)
        ? typeof dto.value.preScreen === 'boolean'
          ? dto.value.preScreen
          : typeof dto.value.enabled === 'boolean'
            ? dto.value.enabled
            : null
        : null;

    const updated = await this.prisma.$transaction(async (tx) => {
      const row = await tx.adminSetting.upsert({
        where: { key },
        create: { key, value, version: nextVersion, updatedBy: user.sub },
        update: { value, version: nextVersion, updatedBy: user.sub },
      });
      await tx.adminSettingVersion.create({
        data: { key, version: nextVersion, value, createdBy: user.sub },
      });
      if (mirrorPreScreen !== null) {
        // 镜像 review.preScreen 单键，兼容 kbars 等既有读取方（12 §7.5）。
        await tx.adminSetting.upsert({
          where: { key: 'review.preScreen' },
          create: {
            key: 'review.preScreen',
            value: mirrorPreScreen,
            version: 1,
            updatedBy: user.sub,
          },
          update: { value: mirrorPreScreen, version: { increment: 1 }, updatedBy: user.sub },
        });
      }
      return row;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'admin.setting.updated',
      targetType: 'setting',
      targetId: key,
      before,
      after: { value: dto.value, version: nextVersion, changeSummary: dto.changeSummary ?? null },
      ...meta,
    });
    await this.outbox.publish(
      'admin.settings.updated',
      { key, version: nextVersion, effectiveAt: updated.updatedAt.toISOString() },
      user.sub,
    );

    const actor = await this.directory.userSummary(user.sub);
    return {
      ...this.settingView(key, updated, actor ? { id: actor.id, name: actor.name } : null),
      status: 'published' as const,
      diff: diffValues(before, dto.value),
      changeSummary: dto.changeSummary ?? null,
    };
  }

  /** `admin.settings.write` 之外再按配置归属校验页签写权限（12 §8.1）。 */
  private assertAreaWrite(key: string, user: JwtPayload): void {
    const areaPermission: Permission | null = key.startsWith('home.')
      ? 'admin.home.write'
      : key.startsWith('care.')
        ? 'admin.care.write'
        : key.startsWith('honor.')
          ? 'admin.honor.write'
          : key.startsWith('review.')
            ? 'admin.review.config.write'
            : null;
    if (areaPermission && !(user.permissions?.includes(areaPermission) ?? false)) {
      throw new DomainError('ADMIN_TAB_FORBIDDEN', '没有该页签的配置写权限', undefined, 403);
    }
  }

  private resolveSettingKey(rawKey: string): string {
    const key = SETTING_ALIASES[rawKey] ?? rawKey;
    if (!SETTING_KEYS.has(key)) {
      throw new DomainError('ADMIN_SETTING_NOT_FOUND', `未知配置 key：${rawKey}`, undefined, 404);
    }
    return key;
  }

  private settingView(
    key: string,
    row: SettingRowLike,
    actor: { id: string; name: string } | null,
  ) {
    return {
      key,
      version: row.version,
      status: 'published' as const,
      value: row.value,
      updatedBy: actor,
      updatedAt: iso(row.updatedAt),
      publishedAt: iso(row.updatedAt),
      sensitiveFields: SENSITIVE_FIELDS[key] ?? [],
      draft: null,
    };
  }

  // ------------------------------------------------------------------- metrics

  async metrics(range: string | undefined) {
    if (range !== undefined && range !== '7d') {
      throw new DomainError('VALIDATION_FAILED', 'range 仅支持 7d', undefined, 422);
    }
    const now = new Date();
    const since = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [
      members,
      newPosts,
      pendingReviews,
      reactions,
      comments,
      answers,
      answerVotes,
      ceoUnreplied,
      qaOpen,
      newsDrafts,
      forumDrafts,
      reviewRow,
      reviewConfigRow,
      careRow,
      honorRow,
      recent,
    ] = await Promise.all([
      this.prisma.user.count({ where: { deletedAt: null, status: 'active' } }),
      this.prisma.forumPost.count({
        where: { deletedAt: null, status: 'published', createdAt: { gte: since } },
      }),
      this.prisma.contentReview.count({ where: { status: 'pending' } }),
      this.prisma.reaction.count({ where: { createdAt: { gte: since } } }),
      this.prisma.comment.count({ where: { deletedAt: null, createdAt: { gte: since } } }),
      this.prisma.answer.count({ where: { deletedAt: null, createdAt: { gte: since } } }),
      this.prisma.answerVote.count({ where: { createdAt: { gte: since } } }),
      this.prisma.ceoMessage.count({ where: { deletedAt: null, repliedAt: null } }),
      this.prisma.question.count({ where: { deletedAt: null, status: 'published', solved: false } }),
      this.prisma.news.count({ where: { deletedAt: null, status: 'draft' } }),
      this.prisma.forumPost.count({ where: { deletedAt: null, status: 'draft' } }),
      this.prisma.adminSetting.findUnique({ where: { key: 'review.preScreen' } }),
      this.prisma.adminSetting.findUnique({ where: { key: 'review.config' } }),
      this.prisma.adminSetting.findUnique({ where: { key: 'care.config' } }),
      this.prisma.adminSetting.findUnique({ where: { key: 'honor.config' } }),
      this.prisma.auditLog.findMany({ orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: 5 }),
    ]);

    const draftUnpublished = newsDrafts + forumDrafts;
    const interactions = reactions + comments + answers + answerVotes;

    const reviewConfig = isRecord(reviewConfigRow?.value) ? reviewConfigRow.value : null;
    let preScreen: boolean;
    if (reviewConfig && typeof reviewConfig.preScreen === 'boolean') {
      preScreen = reviewConfig.preScreen;
    } else if (reviewConfig && typeof reviewConfig.enabled === 'boolean') {
      preScreen = reviewConfig.enabled;
    } else {
      preScreen = typeof reviewRow?.value === 'boolean' ? reviewRow.value : true;
    }
    const slaHours = reviewConfig
      ? Math.max(1, Math.min(48, intOf(reviewConfig, 'slaHours', 24)))
      : 24;

    const todos: Array<Record<string, unknown>> = [];
    if (pendingReviews > 0) {
      todos.push({
        key: 'review_pending',
        count: pendingReviews,
        title: '条内容待审核',
        desc: preScreen ? `先审后发已开启，${slaHours} 小时内应给出结果` : `先发后审，${slaHours} 小时内应给出结果`,
        link: '/admin/review',
        severity: 'warning',
      });
    }
    if (ceoUnreplied > 0) {
      todos.push({
        key: 'ceo_unreplied',
        count: ceoUnreplied,
        title: '条「雷总在线」留言未回复',
        desc: '未回复的按点赞排序展示',
        link: '/ceo',
        severity: 'normal',
      });
    }
    if (qaOpen > 0) {
      todos.push({
        key: 'qa_open',
        count: qaOpen,
        title: '个问题还等人回答',
        desc: '超过 3 天未解决的标红',
        link: '/qa',
        severity: 'normal',
      });
    }
    if (draftUnpublished > 0) {
      todos.push({
        key: 'draft_unpublished',
        count: draftUnpublished,
        title: '篇草稿未发布',
        desc: '草稿只对作者自己可见',
        link: '/admin/review',
        severity: 'normal',
      });
    }

    const care = careRow?.value ?? {};
    const honor = honorRow?.value ?? {};
    const anniversaryPopup = boolOf(care, 'anniversaryPopup', boolOf(care, 'anniversaryPopupEnabled', true));
    const blessingWall = boolOf(
      care,
      'blessingWall',
      boolOf(care, 'wishWallReadOnly', false) ? false : true,
    );
    const overtimeCareEnabled = boolOf(care, 'overtimeCareEnabled', true);
    const votingEnabled = boolOf(honor, 'votingEnabled', true);

    const policies = [
      {
        key: 'review.preScreen',
        label: '发帖审核',
        value: preScreen ? '先审后发' : '先发后审',
        status: preScreen ? 'on' : 'off',
        updatedAt: iso(reviewConfigRow?.updatedAt ?? reviewRow?.updatedAt),
      },
      {
        key: 'care.anniversaryPopup',
        label: '入司日弹窗',
        value: anniversaryPopup ? '已开启' : '已关闭',
        status: anniversaryPopup ? 'on' : 'off',
        updatedAt: iso(careRow?.updatedAt),
      },
      {
        key: 'care.blessingWall',
        label: '祝福墙',
        value: blessingWall ? '开放' : '只读',
        status: blessingWall ? 'on' : 'off',
        updatedAt: iso(careRow?.updatedAt),
      },
      {
        key: 'care.overtimeCareEnabled',
        label: '加班关怀包',
        value: overtimeCareEnabled ? '已开启' : '已关闭',
        status: overtimeCareEnabled ? 'on' : 'off',
        updatedAt: iso(careRow?.updatedAt),
      },
      {
        key: 'honor.votingEnabled',
        label: '季度评选投票',
        value: votingEnabled ? '进行中' : '已结束',
        status: votingEnabled ? 'on' : 'off',
        updatedAt: iso(honorRow?.updatedAt),
      },
    ];

    const actors = await this.directory.usersByIds(
      recent.map((r) => r.actorId).filter((id): id is string => Boolean(id)),
    );

    return {
      generatedAt: now.toISOString(),
      rangeDays: 7,
      kpis: { members, newPosts, pendingReviews, interactions },
      todos,
      policies,
      recentActions: recent.map((row) => ({
        id: row.id,
        actorName: row.actorId ? actors.get(row.actorId)?.name ?? '未知成员' : '系统',
        action: row.action,
        targetType: row.targetType,
        targetId: row.targetId,
        targetLabel: this.targetLabel(row.targetType, row.targetId),
        createdAt: row.createdAt.toISOString(),
      })),
    };
  }

  /** 7 个页签的只读统计；review 仅汇总，队列与处理归 06/07/08/02。 */
  async stats() {
    const now = new Date();
    const since30d = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [members, pendingReviews, careClaims, openPeriods, auditLogs, settings, drafts] =
      await Promise.all([
        this.prisma.user.count({ where: { deletedAt: null, status: 'active' } }),
        this.prisma.contentReview.count({ where: { status: 'pending' } }),
        this.prisma.careClaim.count({ where: { claimedAt: { gte: monthStart } } }),
        this.prisma.honorPeriod.count({ where: { status: { in: ['draft', 'open', 'voting'] } } }),
        this.prisma.auditLog.count({ where: { createdAt: { gte: since30d } } }),
        this.prisma.adminSetting.count(),
        this.prisma.news.count({ where: { deletedAt: null, status: 'draft' } }),
      ]);

    return {
      generatedAt: now.toISOString(),
      tabs: [
        { key: 'overview', owned: true, owner: 'admin', count: null, data: 'GET /admin/metrics' },
        {
          key: 'review',
          owned: false,
          owner: 'forum/qa/kbars/news',
          count: pendingReviews,
          data: 'GET /admin/reviews/summary',
          note: '审核队列与通过/驳回由内容模块实现，admin 只做聚合。',
        },
        { key: 'home', owned: true, owner: 'admin', count: drafts, data: 'GET /admin/settings?key=home.config' },
        { key: 'care', owned: true, owner: 'admin', count: careClaims, data: 'GET /admin/settings?key=care.config' },
        { key: 'honor', owned: true, owner: 'admin', count: openPeriods, data: 'GET /admin/settings?key=honor.config' },
        { key: 'members', owned: true, owner: 'admin', count: members, data: 'GET /admin/members' },
        { key: 'logs', owned: true, owner: 'admin', count: auditLogs, data: 'GET /admin/audit-logs' },
      ],
      settingsKeys: settings,
    };
  }

  /** 审核队列聚合；处理动作不在 admin 模块实现。 */
  async reviewsSummary() {
    const [byStatus, byTarget, pending] = await Promise.all([
      this.prisma.contentReview.groupBy({ by: ['status'], _count: { _all: true } }),
      this.prisma.contentReview.groupBy({ by: ['targetType', 'status'], _count: { _all: true } }),
      this.prisma.contentReview.findMany({
        where: { status: 'pending' },
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
        take: 20,
        select: { targetType: true, targetId: true, submittedBy: true, createdAt: true },
      }),
    ]);

    const statusCounts: Record<string, number> = {};
    for (const row of byStatus) statusCounts[row.status] = row._count._all;
    const targetCounts: Record<string, Record<string, number>> = {};
    for (const row of byTarget) {
      targetCounts[row.targetType] ??= {};
      targetCounts[row.targetType][row.status] = row._count._all;
    }

    return {
      ownedBy: 'forum/qa/kbars/news',
      note: 'admin 只提供聚合；审核通过/驳回与通知以各内容模块契约为准。',
      statusCounts,
      targetCounts,
      pending: pending.map((row) => ({
        targetType: row.targetType,
        targetId: row.targetId,
        submittedBy: row.submittedBy,
        submittedAt: row.createdAt.toISOString(),
      })),
    };
  }

  // ------------------------------------------------------------------- members

  async listMembers(query: MemberListQueryDto) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const role = query.role ?? 'all';
    const status = query.status ?? 'active';

    let deptIds: string[] | undefined;
    if (query.deptId) {
      const dept = await this.prisma.department.findUnique({
        where: { id: query.deptId },
        select: { id: true, path: true },
      });
      if (!dept) throw new DomainError('VALIDATION_FAILED', '部门不存在', undefined, 422);
      const children = dept.path
        ? await this.prisma.department.findMany({
            where: { path: { startsWith: `${dept.path}/` } },
            select: { id: true },
          })
        : [];
      deptIds = [dept.id, ...children.map((c) => c.id)];
    }

    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      ...(role !== 'all' ? { role } : {}),
      ...(status === 'active' ? { status: 'active' } : {}),
      ...(status === 'disabled' ? { status: { not: 'active' } } : {}),
      ...(deptIds ? { deptId: { in: deptIds } } : {}),
      ...(query.q
        ? {
            OR: [
              { name: { contains: query.q, mode: 'insensitive' } },
              { employeeNo: { contains: query.q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.user.findMany({
        where,
        orderBy: [{ name: 'asc' }, { id: 'asc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.user.count({ where }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const summaries = await this.directory.usersByIds(page.map((u) => u.id));

    const items = page.map((u) => {
      const summary = summaries.get(u.id);
      return {
        id: u.id,
        name: u.name,
        deptId: u.deptId,
        dept: summary?.deptName ?? null,
        title: u.title,
        role: u.role,
        status: u.status,
        avatarUrl: null,
      };
    });

    const result = pageResult(
      items,
      hasMore ? encodeCursor({ skip: skip + limit }) : null,
      total,
    );
    if (skip !== 0) return result;

    const roleRows = await this.prisma.user.groupBy({
      by: ['role'],
      where: { deletedAt: null, status: 'active' },
      _count: { _all: true },
    });
    const roleCounts: Record<string, number> = { employee: 0, reviewer: 0, admin: 0, ceo: 0 };
    for (const row of roleRows) roleCounts[row.role] = row._count._all;

    return { ...result, roleCounts };
  }

  async changeRole(id: string, dto: ChangeRoleDto, user: JwtPayload, meta: RequestMeta) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target || target.deletedAt) {
      throw new DomainError('ADMIN_MEMBER_NOT_FOUND', '成员不存在', undefined, 404);
    }
    if (target.id === user.sub) {
      throw new DomainError('ADMIN_ROLE_SELF_CHANGE', '不能修改自己的角色', undefined, 403);
    }
    if (target.role === 'ceo') {
      throw new DomainError('ADMIN_ROLE_CEO_IMMUTABLE', 'CEO 角色固定不可修改', undefined, 409);
    }
    if (dto.confirm !== true) {
      throw new DomainError('VALIDATION_FAILED', '必须二次确认', undefined, 422);
    }
    if (dto.role === 'admin' && target.status !== 'active') {
      throw new DomainError('ADMIN_MEMBER_STATUS_INVALID', '请先启用该成员再授予管理员', undefined, 409);
    }
    if (target.role === 'admin' && dto.role !== 'admin') {
      const activeAdmins = await this.prisma.user.count({
        where: { deletedAt: null, status: 'active', role: 'admin' },
      });
      if (activeAdmins <= 1) {
        throw new DomainError('ADMIN_ROLE_LAST_ADMIN', '不能降级最后一名管理员', undefined, 409);
      }
    }

    const now = new Date();
    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { role: dto.role } }),
      this.prisma.session.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'admin.role.changed',
      targetType: 'user',
      targetId: id,
      before: { role: target.role },
      after: { role: updated.role, reason: dto.reason, targetUserId: id },
      ...meta,
    });
    await this.outbox.publish(
      'admin.role.changed',
      { targetUserId: id, beforeRole: target.role, afterRole: updated.role, reason: dto.reason },
      user.sub,
    );

    const actor = await this.directory.userSummary(user.sub);
    return {
      id: updated.id,
      name: updated.name,
      beforeRole: target.role,
      role: updated.role,
      status: updated.status,
      changedBy: actor ? { id: actor.id, name: actor.name } : { id: user.sub, name: '管理员' },
      changedAt: now.toISOString(),
      approval: null,
    };
  }

  async changeMemberStatus(
    id: string,
    dto: ChangeMemberStatusDto,
    user: JwtPayload,
    meta: RequestMeta,
  ) {
    const target = await this.prisma.user.findUnique({ where: { id } });
    if (!target || target.deletedAt) {
      throw new DomainError('ADMIN_MEMBER_NOT_FOUND', '成员不存在', undefined, 404);
    }
    if (target.id === user.sub) {
      throw new DomainError('ADMIN_SELF_ROLE_FORBIDDEN', '不能停用自己', undefined, 403);
    }
    if (target.role === 'ceo') {
      throw new DomainError('ADMIN_ROLE_CEO_IMMUTABLE', 'CEO 账号不可停用', undefined, 409);
    }
    if (dto.confirm !== true) {
      throw new DomainError('VALIDATION_FAILED', '必须二次确认', undefined, 422);
    }
    if (target.status === dto.status) {
      return {
        id: target.id,
        name: target.name,
        status: target.status,
        changedBy: { id: user.sub, name: '管理员' },
        changedAt: null,
        changed: false,
      };
    }
    if (dto.status === 'disabled' && target.role === 'admin') {
      const activeAdmins = await this.prisma.user.count({
        where: { deletedAt: null, status: 'active', role: 'admin' },
      });
      if (activeAdmins <= 1) {
        throw new DomainError('ADMIN_ROLE_LAST_ADMIN', '不能停用最后一名管理员', undefined, 409);
      }
    }

    const now = new Date();
    const [updated] = await this.prisma.$transaction([
      this.prisma.user.update({ where: { id }, data: { status: dto.status } }),
      ...(dto.status === 'disabled'
        ? [
            this.prisma.session.updateMany({
              where: { userId: id, revokedAt: null },
              data: { revokedAt: now },
            }),
          ]
        : []),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: dto.status === 'disabled' ? 'admin.member.disabled' : 'admin.member.enabled',
      targetType: 'user',
      targetId: id,
      before: { status: target.status },
      after: { status: updated.status, reason: dto.reason },
      ...meta,
    });
    await this.outbox.publish(
      'admin.member.status.changed',
      { targetUserId: id, beforeStatus: target.status, afterStatus: updated.status, reason: dto.reason },
      user.sub,
    );

    const actor = await this.directory.userSummary(user.sub);
    return {
      id: updated.id,
      name: updated.name,
      status: updated.status,
      changedBy: actor ? { id: actor.id, name: actor.name } : { id: user.sub, name: '管理员' },
      changedAt: now.toISOString(),
      changed: true,
    };
  }

  // --------------------------------------------------------------------- roles

  async listRoles() {
    const [rows, roleRows] = await Promise.all([
      this.prisma.role.findMany({
        where: { code: { in: ADMIN_ROLES } },
        orderBy: { code: 'asc' },
      }),
      this.prisma.user.groupBy({
        by: ['role'],
        where: { deletedAt: null, status: 'active' },
        _count: { _all: true },
      }),
    ]);

    const counts: Record<string, number> = {};
    for (const row of roleRows) counts[row.role] = row._count._all;

    const byCode = new Map(rows.map((row) => [row.code, row]));
    const roles = ADMIN_ROLES.map((code) => {
      const row = byCode.get(code);
      const stored = Array.isArray(row?.permissions) ? (row?.permissions as Permission[]) : null;
      return {
        code,
        name: ROLE_NAMES[code] ?? row?.name ?? code,
        permissions: stored ?? permissionsForRole(code),
        userCount: counts[code] ?? 0,
      };
    });

    return {
      roles,
      matrix: ROLE_MATRIX,
      readOnly: true,
      source: '17-登录与权限.md',
    };
  }

  // ----------------------------------------------------------------- audit logs

  async listAuditLogs(query: AuditLogQueryDto) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const now = new Date();
    const from = query.from ? new Date(query.from) : new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const to = query.to ? new Date(query.to) : now;

    if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) {
      throw new DomainError('VALIDATION_FAILED', '时间格式无效', undefined, 422);
    }
    if (from > to) {
      throw new DomainError('VALIDATION_FAILED', 'from 不能晚于 to', undefined, 422);
    }
    if (to.getTime() - from.getTime() > 366 * 24 * 60 * 60 * 1000) {
      throw new DomainError('VALIDATION_FAILED', '查询跨度不能超过 366 天', undefined, 422);
    }

    const where: Prisma.AuditLogWhereInput = {
      createdAt: { gte: from, lte: to },
      ...(query.actorId ? { actorId: query.actorId } : {}),
      ...(query.action ? { action: query.action } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
      ...(query.targetId ? { targetId: query.targetId } : {}),
    };

    const [rows, total] = await Promise.all([
      this.prisma.auditLog.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.auditLog.count({ where }),
    ]);
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const actors = await this.directory.usersByIds(
      page.map((row) => row.actorId).filter((id): id is string => Boolean(id)),
    );

    const items = page.map((row) => ({
      id: row.id,
      actor: row.actorId
        ? { id: row.actorId, name: actors.get(row.actorId)?.name ?? '未知成员' }
        : null,
      action: row.action,
      targetType: row.targetType,
      targetId: row.targetId,
      targetLabel: this.targetLabel(row.targetType, row.targetId),
      before: row.before,
      after: row.after,
      ip: row.ip,
      ua: row.ua,
      requestId: row.requestId,
      createdAt: row.createdAt.toISOString(),
    }));

    return {
      ...pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total),
      archivedBefore: new Date(now.getFullYear() - 2, now.getMonth(), now.getDate()).toISOString(),
    };
  }

  private targetLabel(targetType: string | null, targetId: string | null): string | null {
    if (!targetType) return null;
    if (targetType === 'setting') {
      return targetId ? KEY_LABELS[targetId] ?? `运营配置「${targetId}」` : '运营配置';
    }
    const label = TARGET_LABELS[targetType] ?? targetType;
    return targetId ? `${label}「${targetId}」` : label;
  }
}
