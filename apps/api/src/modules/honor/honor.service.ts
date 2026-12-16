import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Permission } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  AddCandidateDto,
  ClosePeriodDto,
  CreatePeriodDto,
  MemberSearchQueryDto,
  OpenPeriodDto,
  PeriodListQueryDto,
  PublishPeriodDto,
  RollbackPeriodDto,
  UpdatePeriodDto,
  VoteDto,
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

interface Person {
  name: string;
  dept: string;
  title: string;
  avatarUrl: string | null;
}

const PERIOD_STATUS_ORDER: Record<string, number> = { open: 0, closed: 1, published: 2, draft: 3 };
const MAX_CANDIDATES = 50;
const ONE_HOUR = 60 * 60 * 1000;

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function asText(value: Prisma.JsonValue | null | undefined): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

@Injectable()
export class HonorService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ------------------------------------------------------------- public reads

  async listPeriods(query: PeriodListQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const canManage = this.can(user, 'honor.manage');
    const status = query.status ?? 'all';
    const includeDraft = canManage && query.includeDraft === true;

    const where: Prisma.HonorPeriodWhereInput = {
      ...(status === 'all' ? (includeDraft ? {} : { status: { not: 'draft' } }) : { status }),
    };

    const rows = await this.prisma.honorPeriod.findMany({ where, orderBy: [{ createdAt: 'desc' }] });
    rows.sort(
      (a, b) =>
        (PERIOD_STATUS_ORDER[a.status] ?? 9) - (PERIOD_STATUS_ORDER[b.status] ?? 9) ||
        (b.deadline?.getTime() ?? 0) - (a.deadline?.getTime() ?? 0) ||
        b.id.localeCompare(a.id),
    );

    const page = rows.slice(skip, skip + limit);
    const hasMore = rows.length > skip + limit;
    const nextCursor = hasMore ? encodeCursor({ skip: skip + limit }) : null;

    const periodIds = page.map((p) => p.id);
    const [activeCandidates, voteRows, myVotes] = await Promise.all([
      periodIds.length
        ? this.prisma.honorCandidate.findMany({
            where: { periodId: { in: periodIds }, status: 'active' },
            select: { periodId: true, userId: true },
          })
        : Promise.resolve([] as Array<{ periodId: string; userId: string }>),
      periodIds.length
        ? this.prisma.honorVote.findMany({
            where: { periodId: { in: periodIds } },
            select: { periodId: true, candidateUserId: true },
          })
        : Promise.resolve([] as Array<{ periodId: string; candidateUserId: string }>),
      periodIds.length
        ? this.prisma.honorVote.findMany({
            where: { periodId: { in: periodIds }, voterId: user.sub },
          })
        : Promise.resolve([]),
    ]);

    const activeSet = new Set(activeCandidates.map((c) => `${c.periodId}:${c.userId}`));
    const countMap = new Map<string, number>();
    const voteTotals = new Map<string, number>();
    for (const candidate of activeCandidates) {
      countMap.set(candidate.periodId, (countMap.get(candidate.periodId) ?? 0) + 1);
    }
    for (const vote of voteRows) {
      if (!activeSet.has(`${vote.periodId}:${vote.candidateUserId}`)) continue;
      voteTotals.set(vote.periodId, (voteTotals.get(vote.periodId) ?? 0) + 1);
    }
    const myVoteMap = new Map(myVotes.map((v) => [v.periodId, v]));

    const items = page.map((p) => {
      const myVote = myVoteMap.get(p.id) ?? null;
      const canVote = this.isOpen(p);
      return {
        id: p.id,
        code: p.code,
        label: p.label,
        title: p.title,
        status: p.status,
        deadline: iso(p.deadline),
        candidateCount: countMap.get(p.id) ?? 0,
        totalVotes: voteTotals.get(p.id) ?? 0,
        resultsPublished: p.status === 'published',
        publishedAt: iso(p.publishedAt),
        myVote: myVote
          ? { candidateUserId: myVote.candidateUserId, votedAt: myVote.createdAt.toISOString() }
          : null,
        canVote,
      };
    });

    return pageResult(items, nextCursor, rows.length);
  }

  async getPeriod(code: string, user: JwtPayload) {
    const period = await this.requirePeriod(code, user);
    const canManage = this.can(user, 'honor.manage');

    const [candidates, myVoteRow, voteCounts] = await Promise.all([
      this.prisma.honorCandidate.findMany({
        where: { periodId: period.id, status: 'active' },
        orderBy: [{ voteCount: 'desc' }, { userId: 'asc' }],
      }),
      this.prisma.honorVote.findUnique({
        where: { periodId_voterId: { periodId: period.id, voterId: user.sub } },
      }),
      this.prisma.honorVote.groupBy({
        by: ['candidateUserId'],
        where: { periodId: period.id },
        _count: { _all: true },
      }),
    ]);

    const activeIds = new Set(candidates.map((c) => c.userId));
    const countMap = new Map(voteCounts.map((v) => [v.candidateUserId, v._count._all]));
    const totalVotes = voteCounts.reduce(
      (sum, v) => (activeIds.has(v.candidateUserId) ? sum + v._count._all : sum),
      0,
    );
    const myVote = myVoteRow && activeIds.has(myVoteRow.candidateUserId) ? myVoteRow : null;
    const people = await this.peopleFor(candidates.map((c) => c.userId));
    const selfCandidate = candidates.some((c) => c.userId === user.sub);

    const items = candidates.map((c) => {
      const person = people.get(c.userId);
      const count = (countMap.get(c.userId) ?? 0) + c.baseVotes;
      return {
        userId: c.userId,
        name: person?.name ?? '同事',
        dept: person?.dept ?? '',
        title: person?.title ?? '',
        avatarUrl: person?.avatarUrl ?? null,
        reason: c.reason ?? '',
        voteCount: count,
        votePercent: totalVotes === 0 ? 0 : Number(((count / totalVotes) * 100).toFixed(1)),
        votedByMe: myVote?.candidateUserId === c.userId,
        status: c.status,
        nominationDept: person?.dept ?? '',
        tags: [] as string[],
      };
    });

    const open = this.isOpen(period);
    const reason = !open ? 'period_closed' : selfCandidate ? 'self_candidate' : 'active_employee';

    return {
      period: {
        id: period.id,
        code: period.code,
        label: period.label,
        title: period.title,
        description: '',
        rules: asText(period.rules) ?? '',
        status: period.status,
        deadline: iso(period.deadline),
        openedAt: null,
        closedAt: null,
        publishedAt: iso(period.publishedAt),
        candidateCount: candidates.length,
        totalVotes,
      },
      candidates: items,
      myVote: myVote
        ? { candidateUserId: myVote.candidateUserId, votedAt: myVote.createdAt.toISOString() }
        : null,
      eligibility: { eligible: open && !selfCandidate, reason },
      permissions: { canVote: open, canManage },
      serverTime: new Date().toISOString(),
    };
  }

  async getResults(code: string, user: JwtPayload) {
    const period = await this.requirePeriod(code, user);
    if (period.status !== 'published') {
      throw new DomainError('HONOR_RESULTS_NOT_PUBLISHED', '结果尚未公布', undefined, 409);
    }

    const [results, participants, totalVotes] = await Promise.all([
      this.prisma.honorResult.findMany({
        where: { periodId: period.id },
        orderBy: [{ createdAt: 'asc' }],
      }),
      this.prisma.honorVote.groupBy({
        by: ['voterId'],
        where: { periodId: period.id },
        _count: { _all: true },
      }),
      this.prisma.honorVote.count({ where: { periodId: period.id } }),
    ]);

    const people = await this.peopleFor(results.map((r) => r.userId));
    const counts = results.length
      ? await this.prisma.honorVote.groupBy({
          by: ['candidateUserId'],
          where: { periodId: period.id, candidateUserId: { in: results.map((r) => r.userId) } },
          _count: { _all: true },
        })
      : [];
    const countMap = new Map(counts.map((c) => [c.candidateUserId, c._count._all]));

    return {
      periodId: period.id,
      periodCode: period.code,
      label: period.label,
      title: period.title,
      publishedAt: iso(period.publishedAt),
      totalVotes,
      participantCount: participants.length,
      winners: results.map((r, index) => {
        const person = people.get(r.userId);
        return {
          rank: index + 1,
          featured: r.featured,
          userId: r.userId,
          name: person?.name ?? '同事',
          dept: person?.dept ?? '',
          title: person?.title ?? '',
          avatarUrl: person?.avatarUrl ?? null,
          award: r.award,
          quote: r.quote ?? '',
          story: r.story ?? '',
          tags: r.tags,
          voteCount: countMap.get(r.userId) ?? 0,
        };
      }),
    };
  }

  // ---------------------------------------------------------------- voting

  async vote(code: string, candidateUserId: string, dto: VoteDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.requirePeriod(code, user);
    this.assertVotable(period);

    const candidate = await this.prisma.honorCandidate.findUnique({
      where: { periodId_userId: { periodId: period.id, userId: candidateUserId } },
    });
    if (!candidate) {
      throw new DomainError('HONOR_CANDIDATE_NOT_FOUND', '候选人不存在', undefined, 404);
    }
    if (candidate.status !== 'active') {
      throw new DomainError('HONOR_CANDIDATE_WITHDRAWN', '候选人已撤回', undefined, 409);
    }
    if (candidate.userId === user.sub) {
      throw new DomainError('HONOR_SELF_VOTE_FORBIDDEN', '不能给自己投票', undefined, 403);
    }

    const existing = await this.prisma.honorVote.findUnique({
      where: { periodId_voterId: { periodId: period.id, voterId: user.sub } },
    });
    const changedFrom = existing && existing.candidateUserId !== candidateUserId ? existing.candidateUserId : null;

    const saved = await this.prisma.honorVote.upsert({
      where: { periodId_voterId: { periodId: period.id, voterId: user.sub } },
      create: {
        periodId: period.id,
        candidateUserId,
        voterId: user.sub,
      },
      update: { candidateUserId },
    });

    const [candidateVotes, totalVotes] = await Promise.all([
      this.prisma.honorVote.count({ where: { periodId: period.id, candidateUserId } }),
      this.prisma.honorVote.count({ where: { periodId: period.id } }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.vote.cast',
      targetType: 'honor_period',
      targetId: period.id,
      before: existing ? { candidateUserId: existing.candidateUserId } : undefined,
      after: { candidateUserId, source: dto.source ?? 'web' },
      ...meta,
    });
    await this.outbox.publish(
      'honor.vote.cast',
      {
        periodId: period.id,
        candidateUserId,
        voterId: user.sub,
        changedFrom,
        votedAt: saved.createdAt.toISOString(),
      },
      user.sub,
    );

    return {
      voteId: saved.id,
      periodId: period.id,
      candidateUserId,
      voteCount: candidateVotes + candidate.baseVotes,
      totalVotes,
      myVote: { candidateUserId, votedAt: saved.createdAt.toISOString() },
      changedFrom,
      votedAt: saved.createdAt.toISOString(),
    };
  }

  async unvote(code: string, candidateUserId: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    const period = await this.requirePeriod(code, user);
    this.assertVotable(period);

    const existing = await this.prisma.honorVote.findUnique({
      where: { periodId_voterId: { periodId: period.id, voterId: user.sub } },
    });
    if (!existing) return; // 幂等
    if (existing.candidateUserId !== candidateUserId) {
      throw new DomainError('HONOR_INVALID_STATE', '当前票不属于该候选人', undefined, 409);
    }

    await this.prisma.honorVote.delete({ where: { id: existing.id } });
    await this.audit.record({
      actorId: user.sub,
      action: 'honor.vote.revoked',
      targetType: 'honor_period',
      targetId: period.id,
      before: { candidateUserId },
      ...meta,
    });
    await this.outbox.publish(
      'honor.vote.revoked',
      { periodId: period.id, candidateUserId, voterId: user.sub, revokedAt: new Date().toISOString() },
      user.sub,
    );
  }

  // ------------------------------------------------------------------ admin

  async createPeriod(dto: CreatePeriodDto, user: JwtPayload, meta: RequestMeta) {
    const deadline = this.parseDeadline(dto.deadline);
    const exists = await this.prisma.honorPeriod.findUnique({ where: { code: dto.code } });
    if (exists) {
      throw new DomainError('HONOR_PERIOD_CODE_EXISTS', '评选期 code 已存在', undefined, 409);
    }

    const period = await this.prisma.honorPeriod.create({
      data: {
        code: dto.code,
        label: dto.label,
        title: dto.title,
        deadline,
        status: 'draft',
        rules: dto.rules ?? undefined,
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.period.created',
      targetType: 'honor_period',
      targetId: period.id,
      after: { code: period.code, deadline: iso(period.deadline) },
      ...meta,
    });
    await this.outbox.publish(
      'honor.period.created',
      { periodId: period.id, code: period.code, deadline: iso(period.deadline) },
      user.sub,
    );

    return {
      id: period.id,
      code: period.code,
      label: period.label,
      title: period.title,
      status: period.status,
      deadline: iso(period.deadline),
      candidateCount: 0,
      createdAt: period.createdAt.toISOString(),
    };
  }

  async updatePeriod(id: string, dto: UpdatePeriodDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);

    const locked = period.status === 'closed' || period.status === 'published';
    if (locked && (dto.label !== undefined || dto.title !== undefined || dto.deadline !== undefined)) {
      throw new DomainError('HONOR_RESULTS_IMMUTABLE', '当前状态仅可修改说明与规则', undefined, 409);
    }

    const deadline = dto.deadline !== undefined ? this.parseDeadline(dto.deadline) : undefined;
    if (deadline && dto.confirm !== true && period.deadline && deadline.getTime() < period.deadline.getTime()) {
      throw new DomainError('HONOR_INVALID_STATE', '缩短截止时间需要 confirm=true', undefined, 409);
    }

    const updated = await this.prisma.honorPeriod.update({
      where: { id: period.id },
      data: {
        ...(dto.label !== undefined ? { label: dto.label } : {}),
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.rules !== undefined ? { rules: dto.rules } : {}),
        ...(deadline ? { deadline } : {}),
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.period.updated',
      targetType: 'honor_period',
      targetId: period.id,
      before: { label: period.label, title: period.title, deadline: iso(period.deadline), rules: asText(period.rules) },
      after: { label: updated.label, title: updated.title, deadline: iso(updated.deadline), rules: asText(updated.rules) },
      ...meta,
    });

    return {
      id: updated.id,
      code: updated.code,
      title: updated.title,
      deadline: iso(updated.deadline),
      status: updated.status,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async openPeriod(id: string, dto: OpenPeriodDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);
    if (dto.confirm !== true) throw new DomainError('VALIDATION_FAILED', '需要 confirm=true', undefined, 422);
    if (period.status === 'open') return this.openResult(period, 0);
    if (period.status !== 'draft') {
      throw new DomainError('HONOR_INVALID_STATE', '只有 draft 评选期可以开启', undefined, 409);
    }
    if (period.deadline && period.deadline.getTime() <= Date.now()) {
      throw new DomainError('HONOR_DEADLINE_PASSED', '截止时间已过', undefined, 422);
    }

    const [candidateCount, otherOpen] = await Promise.all([
      this.prisma.honorCandidate.count({ where: { periodId: period.id, status: 'active' } }),
      this.prisma.honorPeriod.count({ where: { status: 'open', id: { not: period.id } } }),
    ]);
    if (candidateCount < 2) {
      throw new DomainError('HONOR_INSUFFICIENT_CANDIDATES', '开启投票至少需要 2 名候选人', undefined, 409);
    }
    if (otherOpen > 0) {
      throw new DomainError('HONOR_INVALID_STATE', '同一时间只允许一个评选期开放投票', undefined, 409);
    }

    const updated = await this.prisma.honorPeriod.update({
      where: { id: period.id },
      data: { status: 'open' },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.period.opened',
      targetType: 'honor_period',
      targetId: period.id,
      before: { status: period.status },
      after: { status: updated.status },
      ...meta,
    });
    await this.outbox.publish('honor.period.opened', { periodId: period.id }, user.sub);

    return this.openResult(updated, candidateCount);
  }

  async closePeriod(id: string, dto: ClosePeriodDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);
    if (dto.confirm !== true) throw new DomainError('VALIDATION_FAILED', '需要 confirm=true', undefined, 422);

    const totalVotes = await this.prisma.honorVote.count({ where: { periodId: period.id } });
    if (period.status === 'closed') {
      return { id: period.id, code: period.code, status: 'closed', closedAt: null, totalVotes };
    }
    if (period.status !== 'open') {
      throw new DomainError('HONOR_INVALID_STATE', '只有 open 评选期可以锁票', undefined, 409);
    }

    const updated = await this.prisma.honorPeriod.update({
      where: { id: period.id },
      data: { status: 'closed' },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.period.closed',
      targetType: 'honor_period',
      targetId: period.id,
      before: { status: period.status },
      after: { status: updated.status, reason: dto.reason },
      ...meta,
    });
    await this.outbox.publish(
      'honor.period.closed',
      { periodId: period.id, closedAt: new Date().toISOString(), actorId: user.sub, reason: dto.reason },
      user.sub,
    );

    return { id: updated.id, code: updated.code, status: updated.status, closedAt: null, totalVotes };
  }

  async publishPeriod(id: string, dto: PublishPeriodDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);
    if (dto.confirm !== true) throw new DomainError('VALIDATION_FAILED', '需要 confirm=true', undefined, 422);
    if (period.status !== 'closed') {
      throw new DomainError('HONOR_INVALID_STATE', '只有 closed 评选期可以发布', undefined, 409);
    }

    const sorted = [...dto.winners].sort((a, b) => a.rank - b.rank);
    sorted.forEach((w, index) => {
      if (w.rank !== index + 1) {
        throw new DomainError('HONOR_WINNER_INVALID', '获奖名次必须从 1 连续递增', undefined, 422);
      }
    });
    if (new Set(sorted.map((w) => w.userId)).size !== sorted.length) {
      throw new DomainError('HONOR_WINNER_INVALID', '获奖人不能重复', undefined, 422);
    }

    const candidates = await this.prisma.honorCandidate.findMany({
      where: { periodId: period.id, status: 'active', userId: { in: sorted.map((w) => w.userId) } },
    });
    const activeIds = new Set(candidates.map((c) => c.userId));
    for (const winner of sorted) {
      if (!activeIds.has(winner.userId)) {
        throw new DomainError('HONOR_WINNER_INVALID', '获奖人必须是本期有效候选人', undefined, 422);
      }
    }

    const publishedAt = new Date();
    const notified = await this.prisma.$transaction(async (tx) => {
      await tx.honorResult.deleteMany({ where: { periodId: period.id } });
      for (const winner of sorted) {
        await tx.honorResult.create({
          data: {
            periodId: period.id,
            userId: winner.userId,
            award: winner.award,
            quote: winner.quote,
            story: winner.story,
            tags: winner.tags,
            featured: winner.rank === 1,
            // SCHEMA_GAPS: honor_results 无 rank 字段；用递增 createdAt 保证 getResults 按发布名次稳定排序。
            createdAt: new Date(publishedAt.getTime() + winner.rank),
          },
        });
      }
      await tx.honorPeriod.update({
        where: { id: period.id },
        data: { status: 'published', publishedAt },
      });
      return sorted.length;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.result.published',
      targetType: 'honor_period',
      targetId: period.id,
      after: {
        winners: sorted.map((w) => ({ userId: w.userId, rank: w.rank, award: w.award })),
        publishedAt: publishedAt.toISOString(),
        note: dto.note ?? null,
      },
      ...meta,
    });
    await this.outbox.publish(
      'honor.result.published',
      {
        periodId: period.id,
        periodCode: period.code,
        periodLabel: period.label,
        winners: sorted.map((w) => ({ userId: w.userId, rank: w.rank, award: w.award })),
        publishedAt: publishedAt.toISOString(),
      },
      user.sub,
    );

    const link = `/honor?period=${period.code}`;
    for (const winner of sorted) {
      await this.notify(
        winner.userId,
        'honor.result',
        `${period.label} 结果公布`,
        '恭喜你获得荣誉，感谢每一位参与投票的同事。',
        link,
      );
    }

    return {
      periodId: period.id,
      periodCode: period.code,
      status: 'published',
      publishedAt: publishedAt.toISOString(),
      winnerCount: notified,
      notifiedUserCount: notified,
    };
  }

  async rollbackPeriod(id: string, dto: RollbackPeriodDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);
    if (dto.confirm !== true) throw new DomainError('VALIDATION_FAILED', '需要 confirm=true', undefined, 422);

    const existing = await this.prisma.honorResult.findMany({ where: { periodId: period.id } });
    if (period.status === 'closed') {
      return {
        id: period.id,
        code: period.code,
        status: 'closed',
        publishedAt: null,
        rolledBackAt: null,
        voidedResultCount: 0,
      };
    }
    if (period.status !== 'published') {
      throw new DomainError('HONOR_INVALID_STATE', '只有 published 评选期可以回滚', undefined, 409);
    }

    await this.prisma.$transaction(async (tx) => {
      // SCHEMA_GAPS: honor_results 无 voided_at，回滚为物理删除。
      await tx.honorResult.deleteMany({ where: { periodId: period.id } });
      await tx.honorPeriod.update({
        where: { id: period.id },
        data: { status: 'closed', publishedAt: null },
      });
    });

    const rolledBackAt = new Date().toISOString();
    await this.audit.record({
      actorId: user.sub,
      action: 'honor.result.rolled_back',
      targetType: 'honor_period',
      targetId: period.id,
      before: { winners: existing.map((r) => r.userId), publishedAt: iso(period.publishedAt) },
      after: { reason: dto.reason },
      ...meta,
    });
    await this.outbox.publish(
      'honor.result.rolled_back',
      { periodId: period.id, reason: dto.reason, actorId: user.sub, rolledBackAt },
      user.sub,
    );

    return {
      id: period.id,
      code: period.code,
      status: 'closed',
      publishedAt: null,
      rolledBackAt,
      voidedResultCount: existing.length,
    };
  }

  async addCandidate(id: string, dto: AddCandidateDto, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);
    if (period.status !== 'draft' && period.status !== 'open') {
      throw new DomainError('HONOR_INVALID_STATE', '只有 draft/open 评选期可以添加候选人', undefined, 409);
    }

    const person = await this.directory.userSummary(dto.userId);
    if (!person) throw new DomainError('HONOR_CANDIDATE_NOT_FOUND', '候选人用户不存在', undefined, 404);

    const existing = await this.prisma.honorCandidate.findUnique({
      where: { periodId_userId: { periodId: period.id, userId: dto.userId } },
    });
    if (existing?.status === 'active') {
      throw new DomainError('HONOR_DUPLICATE_CANDIDATE', '该员工已在本期候选人名单中', undefined, 409);
    }

    let candidate;
    if (existing) {
      candidate = await this.prisma.honorCandidate.update({
        where: { id: existing.id },
        data: { status: 'active', reason: dto.reason, baseVotes: dto.baseVotes ?? existing.baseVotes },
      });
    } else {
      const count = await this.prisma.honorCandidate.count({ where: { periodId: period.id } });
      if (count >= MAX_CANDIDATES) {
        throw new DomainError('VALIDATION_FAILED', `候选人上限为 ${MAX_CANDIDATES} 人`, undefined, 422);
      }
      candidate = await this.prisma.honorCandidate.create({
        data: {
          periodId: period.id,
          userId: dto.userId,
          reason: dto.reason,
          baseVotes: dto.baseVotes ?? 0,
          status: 'active',
        },
      });
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.candidate.added',
      targetType: 'honor_period',
      targetId: period.id,
      after: { userId: candidate.userId, reason: candidate.reason },
      ...meta,
    });
    await this.outbox.publish(
      'honor.candidate.changed',
      { periodId: period.id, userId: candidate.userId, action: 'added' },
      user.sub,
    );

    return {
      periodId: period.id,
      userId: candidate.userId,
      name: person.name,
      dept: person.deptName ?? '',
      reason: candidate.reason ?? '',
      baseVotes: candidate.baseVotes,
      status: candidate.status,
      createdAt: candidate.createdAt.toISOString(),
    };
  }

  async withdrawCandidate(id: string, candidateUserId: string, user: JwtPayload, meta: RequestMeta) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { id } });
    if (!period) throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在', undefined, 404);
    if (period.status !== 'draft' && period.status !== 'open') {
      throw new DomainError('HONOR_INVALID_STATE', '只有 draft/open 评选期可以撤回候选人', undefined, 409);
    }

    const candidate = await this.prisma.honorCandidate.findUnique({
      where: { periodId_userId: { periodId: period.id, userId: candidateUserId } },
    });
    if (!candidate) throw new DomainError('HONOR_CANDIDATE_NOT_FOUND', '候选人不存在', undefined, 404);

    const totalVotes = await this.prisma.honorVote.count({ where: { periodId: period.id } });
    if (candidate.status === 'withdrawn') {
      return {
        periodId: period.id,
        userId: candidate.userId,
        status: 'withdrawn',
        withdrawnVoteCount: 0,
        totalVotes,
        withdrawnAt: null,
      };
    }

    const withdrawnVoteCount = await this.prisma.honorVote.count({
      where: { periodId: period.id, candidateUserId },
    });
    // SCHEMA_GAPS: honor_votes 无 invalidated_at，票记录保留但候选人 withdrawn 后不再计票。
    const updated = await this.prisma.honorCandidate.update({
      where: { id: candidate.id },
      data: { status: 'withdrawn' },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'honor.candidate.withdrawn',
      targetType: 'honor_period',
      targetId: period.id,
      before: { userId: candidate.userId, status: candidate.status },
      after: { userId: updated.userId, status: updated.status, invalidatedVoteCount: withdrawnVoteCount },
      ...meta,
    });
    await this.outbox.publish(
      'honor.candidate.changed',
      { periodId: period.id, userId: candidate.userId, action: 'withdrawn', invalidatedVoteCount: withdrawnVoteCount },
      user.sub,
    );

    return {
      periodId: period.id,
      userId: candidate.userId,
      status: updated.status,
      withdrawnVoteCount,
      totalVotes: totalVotes - withdrawnVoteCount,
      withdrawnAt: new Date().toISOString(),
    };
  }

  /** 添加候选人弹窗的在职成员搜索；仅返回最小字段，权限由控制器 honr.manage 校验。 */
  async searchMembers(query: MemberSearchQueryDto) {
    const limit = parseLimit(query.limit);
    const where: Prisma.UserWhereInput = {
      deletedAt: null,
      status: 'active',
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
        take: limit,
      }),
      this.prisma.user.count({ where }),
    ]);
    const summaries = await this.directory.usersByIds(rows.map((u) => u.id));
    const items = rows.map((u) => {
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
    return pageResult(items, null, total);
  }

  // ----------------------------------------------------------------- helpers

  private async requirePeriod(code: string, user: JwtPayload) {
    const period = await this.prisma.honorPeriod.findUnique({ where: { code } });
    if (!period || (period.status === 'draft' && !this.can(user, 'honor.manage'))) {
      throw new DomainError('HONOR_PERIOD_NOT_FOUND', '评选期不存在或尚未公开', undefined, 404);
    }
    return period;
  }

  private assertVotable(period: { status: string; deadline: Date | null }) {
    if (period.status === 'closed' || period.status === 'published') {
      throw new DomainError('HONOR_VOTING_CLOSED', '投票已结束', undefined, 409);
    }
    if (period.status !== 'open') {
      throw new DomainError('HONOR_VOTING_NOT_OPEN', '投票尚未开始', undefined, 409);
    }
    if (period.deadline && period.deadline.getTime() <= Date.now()) {
      throw new DomainError('HONOR_VOTING_CLOSED', '投票已结束', undefined, 409);
    }
  }

  private isOpen(period: { status: string; deadline: Date | null }): boolean {
    return period.status === 'open' && (!period.deadline || period.deadline.getTime() > Date.now());
  }

  private parseDeadline(raw: string): Date {
    const deadline = new Date(raw);
    if (Number.isNaN(deadline.getTime())) {
      throw new DomainError('VALIDATION_FAILED', '截止时间格式无效', undefined, 422);
    }
    if (deadline.getTime() <= Date.now() + ONE_HOUR) {
      throw new DomainError('HONOR_DEADLINE_PASSED', '截止时间必须晚于当前时间 1 小时', undefined, 422);
    }
    return deadline;
  }

  private openResult(period: { id: string; code: string; status: string }, candidateCount: number) {
    return {
      id: period.id,
      code: period.code,
      status: period.status,
      openedAt: new Date().toISOString(),
      candidateCount,
    };
  }

  private async peopleFor(ids: string[]): Promise<Map<string, Person>> {
    const map = new Map<string, Person>();
    const users = await this.directory.usersByIds(ids);
    for (const [id, summary] of users) {
      map.set(id, {
        name: summary.name,
        dept: summary.deptName ?? '',
        title: summary.title ?? '',
        avatarUrl: null,
      });
    }
    return map;
  }

  private can(user: JwtPayload, permission: Permission): boolean {
    return user.permissions?.includes(permission) ?? false;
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
