import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { Permission } from '@bd/shared';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import type { RequestMeta } from '../../common/decorators';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  AdminPollListQueryDto,
  CastVoteDto,
  ClosePollDto,
  CreatePollDto,
  PollListQueryDto,
  PollResultsQueryDto,
  UpdatePollDto,
} from './dto';

interface PollRow {
  id: string;
  title: string;
  description: string | null;
  multi: boolean;
  kind: string;
  anonymous: boolean;
  allowRevote: boolean;
  endAt: Date | null;
  status: string;
  authorId: string;
  closedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

interface OptionRow {
  id: string;
  pollId: string;
  text: string;
  sort: number;
  voteCount: number;
}

interface VoteRow {
  id: string;
  pollId: string;
  optionId: string;
  userId: string;
  createdAt: Date;
  updatedAt: Date;
}

interface PollCursor {
  skip: number;
  [key: string]: unknown;
}

interface AuthorView {
  id: string;
  name: string;
  dept: string | null;
}

const MIN_END_MS = 10 * 60 * 1000;
const MAX_END_MS = 365 * 24 * 60 * 60 * 1000;

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function hasPerm(user: JwtPayload, permission: Permission): boolean {
  return Array.isArray(user.permissions) && user.permissions.includes(permission);
}

function effectiveStatus(poll: PollRow, now: Date): string {
  if (poll.status === 'open' && poll.endAt && poll.endAt.getTime() <= now.getTime()) {
    return 'closed';
  }
  return poll.status;
}

function percent(count: number, total: number): number {
  return total > 0 ? Math.round((count / total) * 100) : 0;
}

function normalizeOptions(input: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of input) {
    const text = raw.trim();
    if (!text) continue;
    if (seen.has(text)) {
      throw new DomainError('VALIDATION_FAILED', '选项内容不得重复', { option: text }, 422);
    }
    seen.add(text);
    result.push(text);
  }
  if (result.length < 2) {
    throw new DomainError('VALIDATION_FAILED', '至少需要 2 个选项', undefined, 422);
  }
  return result;
}

function parseEndAt(raw: string): Date {
  const value = new Date(raw);
  if (Number.isNaN(value.getTime())) {
    throw new DomainError('VALIDATION_FAILED', '截止时间格式无效', undefined, 422);
  }
  return value;
}

@Injectable()
export class PollsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // ---------------------------------------------------------------- helpers

  private canManage(user: JwtPayload, poll: PollRow): boolean {
    return poll.authorId === user.sub || hasPerm(user, 'polls.manage');
  }

  private isAdmin(user: JwtPayload): boolean {
    return hasPerm(user, 'polls.manage') || hasPerm(user, 'admin.access');
  }

  private async findPoll(id: string): Promise<PollRow> {
    const poll = await this.prisma.poll.findFirst({ where: { id, deletedAt: null } });
    if (!poll) throw new DomainError('POLL_NOT_FOUND', '投票不存在或不可见', undefined, 404);
    return poll;
  }

  private async loadRelated(pollIds: string[]): Promise<{ options: OptionRow[]; votes: VoteRow[] }> {
    if (pollIds.length === 0) return { options: [], votes: [] };
    const [options, votes] = await Promise.all([
      this.prisma.pollOption.findMany({
        where: { pollId: { in: pollIds } },
        orderBy: [{ pollId: 'asc' }, { sort: 'asc' }],
      }),
      this.prisma.pollVote.findMany({ where: { pollId: { in: pollIds } } }),
    ]);
    return { options, votes };
  }

  private async authorOf(authorId: string): Promise<AuthorView | null> {
    const summary = await this.directory.userSummary(authorId);
    if (!summary) return null;
    return { id: summary.id, name: summary.name, dept: summary.deptName ?? null };
  }

  private buildItem(
    poll: PollRow,
    options: OptionRow[],
    votes: VoteRow[],
    user: JwtPayload,
    author: AuthorView | null,
    forceShow = false,
  ) {
    const now = new Date();
    const status = effectiveStatus(poll, now);
    const myVotes = votes.filter((vote) => vote.userId === user.sub);
    const hasVoted = myVotes.length > 0;
    const manage = forceShow || this.canManage(user, poll);
    const showCounts = forceShow || status === 'closed' || hasVoted || manage;
    const totalVotes = options.reduce((sum, option) => sum + option.voteCount, 0);
    const participantCount = new Set(votes.map((vote) => vote.userId)).size;
    const myOptionIds = myVotes.map((vote) => vote.optionId);
    const isOpen = status === 'open';
    const canVote = isOpen && (!hasVoted || poll.allowRevote);
    const canRevote = isOpen && hasVoted && poll.allowRevote;

    return {
      id: poll.id,
      title: poll.title,
      description: poll.description,
      status,
      kind: poll.kind,
      multi: poll.multi,
      anonymous: poll.anonymous,
      allowRevote: poll.allowRevote,
      endAt: iso(poll.endAt),
      closedAt: iso(poll.closedAt),
      createdAt: iso(poll.createdAt),
      updatedAt: iso(poll.updatedAt),
      author,
      optionCount: options.length,
      hasVoted,
      myOptionIds,
      totalVotes: showCounts ? totalVotes : null,
      participantCount: showCounts ? participantCount : null,
      resultVisibility: showCounts
        ? status === 'closed'
          ? 'closed'
          : hasVoted
            ? 'visible'
            : 'preview'
        : 'hidden',
      options: options.map((option) => ({
        id: option.id,
        text: option.text,
        sort: option.sort,
        voteCount: showCounts ? option.voteCount : null,
        votePercent: showCounts ? percent(option.voteCount, totalVotes) : null,
        selected: myOptionIds.includes(option.id),
      })),
      permissions: {
        canVote,
        canRevote,
        canManage: manage,
        canClose: isOpen && hasPerm(user, 'polls.close'),
        canSeeResults: showCounts,
      },
    };
  }

  // ---------------------------------------------------------------- list

  async list(query: PollListQueryDto, user: JwtPayload) {
    if (query.kind === 'survey') {
      throw new DomainError('VALIDATION_FAILED', 'v1.0 暂不支持问卷类型', undefined, 422);
    }

    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<PollCursor>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const now = new Date();
    const status = query.status ?? 'all';

    const where: Prisma.PollWhereInput = { deletedAt: null };
    if (query.mine) where.authorId = user.sub;

    const filters: Prisma.PollWhereInput[] = [];
    if (status === 'open') {
      filters.push({ status: 'open' }, { OR: [{ endAt: null }, { endAt: { gt: now } }] });
    } else if (status === 'closed') {
      filters.push({
        OR: [{ status: 'closed' }, { status: 'open', endAt: { lte: now } }],
      });
    } else if (!query.mine) {
      filters.push({ status: { in: ['open', 'closed'] } });
    }
    if (filters.length > 0) where.AND = filters;

    const [rows, total] = await Promise.all([
      this.prisma.poll.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.poll.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const { options, votes } = await this.loadRelated(pageRows.map((row) => row.id));
    const authors = await this.directory.usersByIds(pageRows.map((row) => row.authorId));

    const items = pageRows.map((poll) => {
      const summary = authors.get(poll.authorId);
      const author: AuthorView | null = summary
        ? { id: summary.id, name: summary.name, dept: summary.deptName ?? null }
        : null;
      return this.buildItem(
        poll,
        options.filter((option) => option.pollId === poll.id),
        votes.filter((vote) => vote.pollId === poll.id),
        user,
        author,
      );
    });

    const nextCursor = hasMore ? encodeCursor({ skip: skip + limit }) : null;
    return { ...pageResult(items, nextCursor, total), serverTime: now.toISOString() };
  }

  // ---------------------------------------------------------------- detail

  async get(id: string, user: JwtPayload) {
    const poll = await this.findPoll(id);
    const manage = this.canManage(user, poll);
    if ((poll.status === 'draft' || poll.status === 'cancelled') && !manage) {
      throw new DomainError('POLL_NOT_FOUND', '投票不存在或不可见', undefined, 404);
    }

    const [{ options, votes }, author] = await Promise.all([
      this.loadRelated([poll.id]),
      this.authorOf(poll.authorId),
    ]);

    const myVotes = votes.filter((vote) => vote.userId === user.sub);
    const myVote =
      myVotes.length > 0
        ? {
            optionIds: myVotes.map((vote) => vote.optionId),
            votedAt: iso(
              myVotes.reduce(
                (min, vote) => (vote.createdAt < min ? vote.createdAt : min),
                myVotes[0].createdAt,
              ),
            ),
            updatedAt: iso(
              myVotes.reduce(
                (max, vote) => (vote.updatedAt > max ? vote.updatedAt : max),
                myVotes[0].updatedAt,
              ),
            ),
          }
        : null;

    return {
      poll: this.buildItem(poll, options, votes, user, author),
      myVote,
      serverTime: new Date().toISOString(),
    };
  }

  // ---------------------------------------------------------------- create

  async create(dto: CreatePollDto, user: JwtPayload, meta?: RequestMeta) {
    if (dto.kind === 'survey') {
      throw new DomainError('VALIDATION_FAILED', 'v1.0 暂不支持问卷类型', undefined, 422);
    }
    if (dto.anonymous === true) {
      throw new DomainError('VALIDATION_FAILED', 'v1.0 暂不支持匿名投票', undefined, 422);
    }

    const options = normalizeOptions(dto.options);
    const now = new Date();
    const endAt = parseEndAt(dto.endAt);
    if (endAt.getTime() < now.getTime() + MIN_END_MS) {
      throw new DomainError('VALIDATION_FAILED', '截止时间需晚于当前时间 10 分钟', undefined, 422);
    }
    if (endAt.getTime() > now.getTime() + MAX_END_MS) {
      throw new DomainError('VALIDATION_FAILED', '截止时间不得超过 365 天', undefined, 422);
    }

    const status = dto.publish === false ? 'draft' : 'open';

    const poll = await this.prisma.$transaction(async (tx) => {
      const created = await tx.poll.create({
        data: {
          title: dto.title,
          description: dto.description ?? null,
          multi: dto.multi ?? false,
          kind: 'poll',
          anonymous: false,
          allowRevote: dto.allowRevote ?? true,
          endAt,
          status,
          authorId: user.sub,
        },
      });
      await tx.pollOption.createMany({
        data: options.map((text, index) => ({
          pollId: created.id,
          text,
          sort: index + 1,
        })),
      });
      return created;
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'poll.create',
      targetType: 'poll',
      targetId: poll.id,
      after: { title: poll.title, status: poll.status, endAt: iso(poll.endAt) },
      ip: meta?.ip,
      ua: meta?.ua,
      requestId: meta?.requestId,
    });

    const createdOptions = await this.prisma.pollOption.findMany({
      where: { pollId: poll.id },
      orderBy: { sort: 'asc' },
    });

    return {
      id: poll.id,
      title: poll.title,
      description: poll.description,
      status: poll.status,
      kind: poll.kind,
      multi: poll.multi,
      anonymous: poll.anonymous,
      allowRevote: poll.allowRevote,
      endAt: iso(poll.endAt),
      optionCount: createdOptions.length,
      options: createdOptions.map((option) => ({
        id: option.id,
        text: option.text,
        sort: option.sort,
      })),
      createdAt: iso(poll.createdAt),
    };
  }

  // ---------------------------------------------------------------- update

  async update(id: string, dto: UpdatePollDto, user: JwtPayload, meta?: RequestMeta) {
    const poll = await this.findPoll(id);
    if (!this.canManage(user, poll)) {
      throw new DomainError('FORBIDDEN_SCOPE', '只能管理本人发起的投票', undefined, 403);
    }
    if (poll.status === 'closed' || poll.status === 'cancelled') {
      throw new DomainError('POLL_CLOSED', '投票已结束或已取消，不能修改', undefined, 409);
    }

    const now = new Date();
    const data: Prisma.PollUpdateInput = {};

    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;

    if (dto.endAt !== undefined) {
      const endAt = parseEndAt(dto.endAt);
      if (endAt.getTime() <= now.getTime()) {
        throw new DomainError('VALIDATION_FAILED', '截止时间必须晚于当前时间', undefined, 422);
      }
      if (poll.endAt && endAt.getTime() < poll.endAt.getTime()) {
        if (!hasPerm(user, 'polls.manage')) {
          throw new DomainError('FORBIDDEN_SCOPE', '缩短截止时间需要管理员权限', undefined, 403);
        }
        if (dto.confirm !== true) {
          throw new DomainError('VALIDATION_FAILED', '缩短截止时间需要 confirm=true', undefined, 422);
        }
      }
      data.endAt = endAt;
    }

    const normalizedOptions = dto.options !== undefined ? normalizeOptions(dto.options) : undefined;
    if (dto.options !== undefined && poll.status !== 'draft') {
      throw new DomainError('POLL_OPTION_LOCKED', '投票发布后选项不可修改', undefined, 409);
    }

    if (dto.allowRevote !== undefined) {
      if (poll.status !== 'draft') {
        const voteCount = await this.prisma.pollVote.count({ where: { pollId: poll.id } });
        if (voteCount > 0) {
          throw new DomainError('POLL_ALREADY_VOTED', '已有投票记录，不能修改改票规则', undefined, 409);
        }
      }
      data.allowRevote = dto.allowRevote;
    }

    let cancelled = false;
    if (dto.status !== undefined) {
      if (dto.status === 'open') {
        if (poll.status !== 'draft') {
          throw new DomainError('POLL_CLOSED', '只有草稿可以发布', undefined, 409);
        }
        data.status = 'open';
      } else if (dto.status === 'cancelled') {
        if (dto.reason === undefined || dto.confirm !== true) {
          throw new DomainError('VALIDATION_FAILED', '取消投票需要 reason 与 confirm=true', undefined, 422);
        }
        data.status = 'cancelled';
        cancelled = true;
      } else {
        throw new DomainError('POLL_CLOSED', '不支持的投票状态流转', undefined, 409);
      }
    }

    const before = { title: poll.title, status: poll.status, endAt: iso(poll.endAt) };

    const updated = await this.prisma.$transaction(async (tx) => {
      const saved = await tx.poll.update({ where: { id: poll.id }, data });
      if (dto.options !== undefined && normalizedOptions) {
        await tx.pollOption.deleteMany({ where: { pollId: poll.id } });
        await tx.pollOption.createMany({
          data: normalizedOptions.map((text, index) => ({
            pollId: poll.id,
            text: text.trim(),
            sort: index + 1,
          })),
        });
      }
      return saved;
    });

    const optionCount = await this.prisma.pollOption.count({ where: { pollId: poll.id } });

    await this.audit.record({
      actorId: user.sub,
      action: cancelled ? 'poll.cancel' : 'poll.update',
      targetType: 'poll',
      targetId: poll.id,
      before,
      after: {
        title: updated.title,
        status: updated.status,
        endAt: iso(updated.endAt),
        reason: cancelled ? dto.reason : undefined,
      },
      ip: meta?.ip,
      ua: meta?.ua,
      requestId: meta?.requestId,
    });

    return {
      id: updated.id,
      status: updated.status,
      title: updated.title,
      endAt: iso(updated.endAt),
      optionCount,
      updatedAt: iso(updated.updatedAt),
    };
  }

  // ---------------------------------------------------------------- votes

  async castVote(id: string, dto: CastVoteDto, user: JwtPayload) {
    const poll = await this.findPoll(id);
    if (poll.kind !== 'poll') {
      throw new DomainError('VALIDATION_FAILED', 'v1.0 暂不支持问卷投票', undefined, 422);
    }

    const now = new Date();
    const status = effectiveStatus(poll, now);
    if (status !== 'open') {
      throw new DomainError('POLL_CLOSED', '投票已结束，不能继续投票', undefined, 409);
    }

    const options = await this.prisma.pollOption.findMany({
      where: { pollId: poll.id },
      orderBy: { sort: 'asc' },
    });
    const optionMap = new Map(options.map((option) => [option.id, option]));
    const next = [...new Set(dto.optionIds.map((optionId) => optionId.trim()))];

    for (const optionId of next) {
      if (!optionMap.has(optionId)) {
        throw new DomainError('POLL_OPTION_INVALID', '选项不属于该投票', { optionId }, 422);
      }
    }

    if (poll.multi) {
      if (next.length < 1 || next.length > options.length) {
        throw new DomainError(
          'POLL_OPTION_INVALID',
          `多选需选择 1—${options.length} 个选项`,
          undefined,
          422,
        );
      }
    } else if (next.length !== 1) {
      throw new DomainError('POLL_OPTION_INVALID', '单选投票只能选择 1 个选项', undefined, 422);
    }

    const existing = await this.prisma.pollVote.findMany({
      where: { pollId: poll.id, userId: user.sub },
    });
    if (existing.length > 0 && !poll.allowRevote) {
      throw new DomainError('POLL_ALREADY_VOTED', '该投票不允许改票', undefined, 409);
    }

    const previous = existing.map((vote) => vote.optionId);
    const previousSet = new Set(previous);
    const nextSet = new Set(next);
    const removed = previous.filter((optionId) => !nextSet.has(optionId));
    const added = next.filter((optionId) => !previousSet.has(optionId));
    const changed = removed.length > 0 || added.length > 0;

    if (changed) {
      await this.prisma.$transaction(async (tx) => {
        if (removed.length > 0) {
          await tx.pollVote.deleteMany({
            where: { pollId: poll.id, userId: user.sub, optionId: { in: removed } },
          });
        }
        for (const optionId of added) {
          await tx.pollVote.upsert({
            where: {
              pollId_userId_optionId: { pollId: poll.id, userId: user.sub, optionId },
            },
            create: { pollId: poll.id, userId: user.sub, optionId },
            update: { updatedAt: new Date() },
          });
        }
        const deltas = new Map<string, number>();
        for (const optionId of removed) deltas.set(optionId, (deltas.get(optionId) ?? 0) - 1);
        for (const optionId of added) deltas.set(optionId, (deltas.get(optionId) ?? 0) + 1);
        for (const [optionId, delta] of deltas) {
          if (delta === 0) continue;
          await tx.pollOption.update({
            where: { id: optionId },
            data: { voteCount: { increment: delta } },
          });
        }
      });
    }

    if (existing.length === 0) {
      await this.outbox.publish(
        'points.earned',
        {
          userId: user.sub,
          eventType: 'poll_vote_cast',
          points: 1,
          eventId: `poll:${poll.id}:${user.sub}`,
          pollId: poll.id,
        },
        user.sub,
      );
    }

    const [freshOptions, votes, mine] = await Promise.all([
      this.prisma.pollOption.findMany({
        where: { pollId: poll.id },
        orderBy: { sort: 'asc' },
      }),
      this.prisma.pollVote.findMany({ where: { pollId: poll.id } }),
      this.prisma.pollVote.findMany({ where: { pollId: poll.id, userId: user.sub } }),
    ]);

    const totalVotes = freshOptions.reduce((sum, option) => sum + option.voteCount, 0);
    const participantCount = new Set(votes.map((vote) => vote.userId)).size;
    const latest = mine.reduce<Date | null>(
      (max, vote) => (!max || vote.updatedAt > max ? vote.updatedAt : max),
      null,
    );

    return {
      pollId: poll.id,
      optionIds: mine.map((vote) => vote.optionId),
      changed,
      previousOptionIds: previous,
      totalVotes,
      participantCount,
      options: freshOptions.map((option) => ({
        optionId: option.id,
        voteCount: option.voteCount,
        votePercent: percent(option.voteCount, totalVotes),
      })),
      votedAt: iso(latest),
      updatedAt: iso(latest),
      resultVisibility: 'visible',
    };
  }

  async retractVote(id: string, user: JwtPayload): Promise<void> {
    const poll = await this.findPoll(id);
    const now = new Date();
    if (effectiveStatus(poll, now) !== 'open') {
      throw new DomainError('POLL_CLOSED', '投票已结束，不能撤票', undefined, 409);
    }

    const existing = await this.prisma.pollVote.findMany({
      where: { pollId: poll.id, userId: user.sub },
    });
    if (existing.length === 0) return;
    if (!poll.allowRevote) {
      throw new DomainError('POLL_ALREADY_VOTED', '该投票不允许撤票', undefined, 409);
    }

    await this.prisma.$transaction(async (tx) => {
      await tx.pollVote.deleteMany({ where: { pollId: poll.id, userId: user.sub } });
      for (const vote of existing) {
        await tx.pollOption.update({
          where: { id: vote.optionId },
          data: { voteCount: { decrement: 1 } },
        });
      }
    });
  }

  // ---------------------------------------------------------------- close

  async close(id: string, dto: ClosePollDto, user: JwtPayload, meta?: RequestMeta) {
    const poll = await this.findPoll(id);
    if (poll.status !== 'open') {
      throw new DomainError('POLL_CLOSED', '投票不在进行中，无法锁票', undefined, 409);
    }

    const closedAt = new Date();
    await this.prisma.poll.update({
      where: { id: poll.id },
      data: { status: 'closed', closedAt },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'poll.close',
      targetType: 'poll',
      targetId: poll.id,
      before: { status: poll.status },
      after: { status: 'closed', closedAt: iso(closedAt), reason: dto.reason },
      ip: meta?.ip,
      ua: meta?.ua,
      requestId: meta?.requestId,
    });

    await this.outbox.publish(
      'poll.closed',
      { pollId: poll.id, reason: dto.reason, closedAt: closedAt.toISOString() },
      user.sub,
    );

    return { id: poll.id, status: 'closed', closedAt: iso(closedAt), reason: dto.reason };
  }

  // ---------------------------------------------------------------- results

  async results(id: string, query: PollResultsQueryDto, user: JwtPayload) {
    const poll = await this.findPoll(id);
    const manage = this.canManage(user, poll);
    if ((poll.status === 'draft' || poll.status === 'cancelled') && !manage) {
      throw new DomainError('POLL_NOT_FOUND', '投票不存在或不可见', undefined, 404);
    }

    const now = new Date();
    const status = effectiveStatus(poll, now);
    const [{ options, votes }] = await Promise.all([this.loadRelated([poll.id])]);
    const hasVoted = votes.some((vote) => vote.userId === user.sub);
    const visible = status === 'closed' || hasVoted || manage;
    if (!visible) {
      throw new DomainError('FORBIDDEN_SCOPE', '投票结束或投票后才能查看结果', undefined, 403);
    }

    const totalVotes = options.reduce((sum, option) => sum + option.voteCount, 0);
    const participantCount = new Set(votes.map((vote) => vote.userId)).size;

    return {
      pollId: poll.id,
      status,
      anonymous: poll.anonymous,
      totalVotes,
      participantCount,
      resultVisibility: status === 'closed' ? 'closed' : hasVoted ? 'visible' : 'preview',
      preview: query.preview === true,
      options: options.map((option) => ({
        optionId: option.id,
        text: option.text,
        sort: option.sort,
        voteCount: option.voteCount,
        votePercent: percent(option.voteCount, totalVotes),
      })),
      serverTime: now.toISOString(),
    };
  }

  // ---------------------------------------------------------------- admin

  async adminList(query: AdminPollListQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<PollCursor>(query.cursor);
    const skip = cursor?.skip ?? 0;

    if (query.format === 'csv') {
      if (!query.id) {
        throw new DomainError('VALIDATION_FAILED', 'CSV 导出需要指定 id', undefined, 422);
      }
      return this.adminCsv(query.id);
    }

    const where: Prisma.PollWhereInput = { deletedAt: null };
    const status = query.status ?? 'all';
    if (status !== 'all') where.status = status;
    if (query.kind && query.kind !== 'all') where.kind = query.kind;
    if (query.authorId) where.authorId = query.authorId;
    if (query.q) where.title = { contains: query.q };
    if (query.id) where.id = query.id;
    if (query.from || query.to) {
      where.createdAt = {
        ...(query.from ? { gte: parseEndAt(query.from) } : {}),
        ...(query.to ? { lte: parseEndAt(query.to) } : {}),
      };
    }

    const [rows, total] = await Promise.all([
      this.prisma.poll.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.poll.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const pageRows = hasMore ? rows.slice(0, limit) : rows;
    const { options, votes } = await this.loadRelated(pageRows.map((row) => row.id));
    const authors = await this.directory.usersByIds(pageRows.map((row) => row.authorId));

    const items = pageRows.map((poll) => {
      const summary = authors.get(poll.authorId);
      const author: AuthorView | null = summary
        ? { id: summary.id, name: summary.name, dept: summary.deptName ?? null }
        : null;
      return this.buildItem(
        poll,
        options.filter((option) => option.pollId === poll.id),
        votes.filter((vote) => vote.pollId === poll.id),
        user,
        author,
        true,
      );
    });

    const nextCursor = hasMore ? encodeCursor({ skip: skip + limit }) : null;
    return {
      ...pageResult(items, nextCursor, total),
      serverTime: new Date().toISOString(),
    };
  }

  private async adminCsv(id: string): Promise<string> {
    const poll = await this.findPoll(id);
    const { options, votes } = await this.loadRelated([poll.id]);
    const totalVotes = options.reduce((sum, option) => sum + option.voteCount, 0);
    const participantCount = new Set(votes.map((vote) => vote.userId)).size;

    const escape = (value: unknown): string => {
      const text = value === null || value === undefined ? '' : String(value);
      return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };

    const header = [
      'poll_id',
      'title',
      'status',
      'kind',
      'anonymous',
      'option_id',
      'option_text',
      'sort',
      'vote_count',
      'vote_percent',
      'total_votes',
      'participant_count',
    ].join(',');

    const lines = options.map((option) =>
      [
        poll.id,
        poll.title,
        poll.status,
        poll.kind,
        poll.anonymous,
        option.id,
        option.text,
        option.sort,
        option.voteCount,
        percent(option.voteCount, totalVotes),
        totalVotes,
        participantCount,
      ]
        .map(escape)
        .join(','),
    );

    return [header, ...lines].join('\n');
  }
}
