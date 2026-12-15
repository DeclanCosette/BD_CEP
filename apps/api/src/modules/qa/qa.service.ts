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
import { RedisService } from '../../infra/redis.service';
import type {
  CreateAnswerDto,
  CreateQuestionDto,
  ModerateQuestionDto,
  QuestionListQueryDto,
  ReportQuestionDto,
  UpdateQuestionDto,
} from './dto';

interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

interface QaAuthor {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

interface CursorState {
  skip: number;
  [key: string]: unknown;
}

const MAX_TAG_COUNT = 5;

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function excerptOf(text: string, max = 80): string {
  const plain = text.replace(/\s+/g, ' ').trim();
  return plain.length > max ? `${plain.slice(0, max)}…` : plain;
}

function normalizeTags(tags?: string[]): string[] {
  if (!tags) return [];
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  if (result.length > MAX_TAG_COUNT) {
    throw new DomainError('QA_VALIDATION_FAILED', `标签最多 ${MAX_TAG_COUNT} 个`, undefined, 422);
  }
  return result;
}

@Injectable()
export class QaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
    private readonly redis: RedisService,
  ) {}

  // ---------------------------------------------------------------- questions

  async listQuestions(query: QuestionListQueryDto, user: JwtPayload) {
    const filter = query.filter ?? 'all';
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    if (query.authorId && query.authorId !== 'me') {
      throw new DomainError('QA_VALIDATION_FAILED', 'authorId 仅支持 me', undefined, 422);
    }

    const where: Prisma.QuestionWhereInput = {
      deletedAt: null,
      ...(query.authorId === 'me'
        ? { authorId: user.sub, status: { in: ['published', 'pending', 'rejected'] } }
        : { status: 'published' }),
      ...(filter === 'solved' ? { solved: true } : {}),
      ...(filter === 'unsolved' ? { solved: false } : {}),
      ...(query.tag ? { tags: { has: query.tag } } : {}),
    };

    const orderBy: Prisma.QuestionOrderByWithRelationInput[] =
      filter === 'solved'
        ? [{ acceptedAt: 'desc' }, { id: 'desc' }]
        : [{ solved: 'asc' }, { createdAt: 'desc' }, { id: 'desc' }];

    const [rows, total] = await Promise.all([
      this.prisma.question.findMany({ where, orderBy, skip, take: limit + 1 }),
      this.prisma.question.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeCursor({ skip: skip + limit }) : null;

    const authors = await this.authorsFor(page.map((q) => q.authorId));
    const items = page.map((q) => this.toQuestionSummary(q, authors, user));

    const firstPage = skip === 0 && filter === 'all' && !query.tag && !query.authorId;
    if (!firstPage) return pageResult(items, nextCursor, total);

    return {
      ...pageResult(items, nextCursor, total),
      stats: await this.stats(),
    };
  }

  async getQuestion(id: string, user: JwtPayload) {
    const question = await this.requireVisibleQuestion(id, user);
    const authors = await this.authorsFor([question.authorId]);
    const viewCount = await this.bumpView(question.id, question.viewCount, user.sub);
    const answerCount = await this.prisma.answer.count({
      where: { questionId: question.id, deletedAt: null },
    });

    const canModerate = this.can(user, 'qa.moderate');
    const isAuthor = question.authorId === user.sub;
    const similar = await this.similarFor(question.title, question.tags, question.id);
    const editable = question.status !== 'archived' && (isAuthor || canModerate);

    return {
      ...this.toQuestionSummary({ ...question, answerCount }, authors, user),
      body: question.body,
      acceptedAnswerId: question.acceptedAnswerId,
      acceptedAt: iso(question.acceptedAt),
      reviewedAt: iso(question.reviewedAt),
      rejectReason: question.rejectReason,
      canAccept: isAuthor && question.status === 'published' && answerCount > 0,
      canEdit: editable,
      similar,
      viewCount,
    };
  }

  async createQuestion(dto: CreateQuestionDto, user: JwtPayload, meta: RequestMeta) {
    this.assertCanWrite(user);
    const tags = normalizeTags(dto.tags);
    const preModeration = process.env.QA_PRE_MODERATION === 'true';
    const status = preModeration ? 'pending' : 'published';

    const question = await this.prisma.question.create({
      data: {
        title: dto.title,
        body: dto.body,
        authorId: user.sub,
        tags,
        status,
      },
    });

    if (preModeration) {
      await this.prisma.contentReview.create({
        data: {
          targetType: 'qa_question',
          targetId: question.id,
          status: 'pending',
          submittedBy: user.sub,
          reason: 'pre_moderation',
        },
      });
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.question.created',
      targetType: 'qa_question',
      targetId: question.id,
      after: { title: question.title, status: question.status, tags },
      ...meta,
    });

    await this.outbox.publish(
      'search.reindex',
      { type: 'qa_question', action: 'upsert', id: question.id },
      user.sub,
    );
    if (status === 'published') {
      await this.outbox.publish(
        'question.created',
        { questionId: question.id, authorId: user.sub, eventId: `question:${question.id}` },
        user.sub,
      );
    }

    const authors = await this.authorsFor([question.authorId]);
    return {
      ...this.toQuestionSummary(question, authors, user),
      body: question.body,
      acceptedAnswerId: null,
      acceptedAt: null,
      reviewedAt: null,
      rejectReason: null,
      canEdit: true,
      canDelete: true,
      canAccept: false,
      similar: [],
    };
  }

  async updateQuestion(id: string, dto: UpdateQuestionDto, user: JwtPayload, meta: RequestMeta) {
    this.assertCanWrite(user);
    const question = await this.requireVisibleQuestion(id, user);
    const canModerate = this.can(user, 'qa.moderate');
    if (question.authorId !== user.sub && !canModerate) {
      throw new DomainError('FORBIDDEN_ROLE', '只能编辑自己的问题', undefined, 403);
    }
    if (question.status === 'archived') {
      throw new DomainError('QA_QUESTION_INVALID_STATE', '已归档的问题不能编辑', undefined, 409);
    }

    const before = {
      title: question.title,
      body: question.body,
      tags: question.tags,
      status: question.status,
    };

    let status = question.status;
    let rejectReason = question.rejectReason;
    if (dto.resubmit && question.status === 'rejected') {
      status = 'pending';
      rejectReason = null;
    }

    const updated = await this.prisma.question.update({
      where: { id: question.id },
      data: {
        ...(dto.title !== undefined ? { title: dto.title } : {}),
        ...(dto.body !== undefined ? { body: dto.body } : {}),
        ...(dto.tags !== undefined ? { tags: normalizeTags(dto.tags) } : {}),
        status,
        rejectReason,
      },
    });

    if (status === 'pending' && question.status !== 'pending') {
      await this.prisma.contentReview.upsert({
        where: { targetType_targetId: { targetType: 'qa_question', targetId: question.id } },
        create: {
          targetType: 'qa_question',
          targetId: question.id,
          status: 'pending',
          submittedBy: user.sub,
          reason: 'pre_moderation',
        },
        update: { status: 'pending', reason: 'pre_moderation', reviewerId: null, reviewedAt: null },
      });
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.question.updated',
      targetType: 'qa_question',
      targetId: question.id,
      before,
      after: { title: updated.title, body: updated.body, tags: updated.tags, status: updated.status },
      ...meta,
    });
    await this.outbox.publish(
      'search.reindex',
      { type: 'qa_question', action: 'upsert', id: question.id },
      user.sub,
    );

    const authors = await this.authorsFor([updated.authorId]);
    return {
      ...this.toQuestionSummary(updated, authors, user),
      body: updated.body,
      acceptedAnswerId: updated.acceptedAnswerId,
      acceptedAt: iso(updated.acceptedAt),
      reviewedAt: iso(updated.reviewedAt),
      rejectReason: updated.rejectReason,
      canEdit: true,
      canDelete: updated.authorId === user.sub || canModerate,
      canAccept: updated.authorId === user.sub && updated.status === 'published',
      similar: [],
    };
  }

  async deleteQuestion(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    this.assertCanWrite(user);
    const question = await this.prisma.question.findUnique({ where: { id } });
    if (!question) return; // 幂等：已删除/不存在均 204
    const canModerate = this.can(user, 'qa.moderate');
    if (question.authorId !== user.sub && !canModerate) {
      throw new DomainError('FORBIDDEN_ROLE', '没有删除该问题的权限', undefined, 403);
    }
    if (question.deletedAt) return;

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.question.update({
        where: { id: question.id },
        data: { deletedAt: now },
      }),
      this.prisma.answer.updateMany({
        where: { questionId: question.id, deletedAt: null },
        data: { deletedAt: now },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.question.deleted',
      targetType: 'qa_question',
      targetId: question.id,
      before: { status: question.status, authorId: question.authorId },
      ...meta,
    });
    await this.outbox.publish(
      'search.reindex',
      { type: 'qa_question', action: 'delete', id: question.id },
      user.sub,
    );
  }

  async suggestSimilar(title: string, tagsRaw: string | undefined, user: JwtPayload) {
    const tags = (tagsRaw ?? '')
      .split(',')
      .map((tag) => tag.trim())
      .filter(Boolean)
      .slice(0, MAX_TAG_COUNT);
    const items = await this.similarFor(title.trim(), tags, undefined);
    return { items: items.map((item) => ({
      id: item.id,
      title: item.title,
      solved: item.solved,
      answerCount: item.answerCount,
    })) };
  }

  async reportQuestion(id: string, dto: ReportQuestionDto, user: JwtPayload, meta: RequestMeta) {
    this.assertCanWrite(user);
    const question = await this.requireVisibleQuestion(id, user);
    await this.prisma.contentReview.upsert({
      where: { targetType_targetId: { targetType: 'qa_question', targetId: question.id } },
      create: {
        targetType: 'qa_question',
        targetId: question.id,
        status: 'pending',
        submittedBy: user.sub,
        reason: 'report',
      },
      update: { status: 'pending', reason: 'report', reviewerId: null, reviewedAt: null },
    });

    if (question.status === 'published') {
      await this.prisma.question.update({
        where: { id: question.id },
        data: { status: 'pending' },
      });
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.question.reported',
      targetType: 'qa_question',
      targetId: question.id,
      after: { reason: dto.reason },
      ...meta,
    });

    return { questionId: question.id, reported: true, status: 'pending' };
  }

  async moderateQuestion(id: string, dto: ModerateQuestionDto, user: JwtPayload, meta: RequestMeta) {
    const question = await this.prisma.question.findUnique({ where: { id } });
    if (!question || question.deletedAt) {
      throw new DomainError('QA_QUESTION_NOT_FOUND', '问题不存在或已被删除', undefined, 404);
    }

    if (dto.action === 'reject' && !dto.reason) {
      throw new DomainError('QA_REJECT_REASON_REQUIRED', '驳回必须填写理由', undefined, 422);
    }

    const statusMap = { pass: 'published', reject: 'rejected', archive: 'archived', restore: 'published' } as const;
    const status = statusMap[dto.action];
    const now = new Date();
    const updated = await this.prisma.question.update({
      where: { id: question.id },
      data: {
        status,
        reviewedAt: now,
        rejectReason: dto.action === 'reject' ? dto.reason ?? null : null,
      },
    });

    await this.prisma.contentReview.upsert({
      where: { targetType_targetId: { targetType: 'qa_question', targetId: question.id } },
      create: {
        targetType: 'qa_question',
        targetId: question.id,
        status: dto.action === 'reject' ? 'rejected' : 'approved',
        submittedBy: question.authorId,
        reviewerId: user.sub,
        reason: dto.reason ?? dto.action,
        reviewedAt: now,
      },
      update: {
        status: dto.action === 'reject' ? 'rejected' : 'approved',
        reviewerId: user.sub,
        reason: dto.reason ?? dto.action,
        reviewedAt: now,
      },
    });

    await this.audit.record({
      actorId: user.sub,
      action: dto.action === 'reject' ? 'admin.review.rejected' : 'admin.review.passed',
      targetType: 'qa_question',
      targetId: question.id,
      before: { status: question.status },
      after: { status, reason: dto.reason ?? null, note: dto.note ?? null },
      ...meta,
    });
    await this.outbox.publish(
      'search.reindex',
      { type: 'qa_question', action: status === 'published' ? 'upsert' : 'delete', id: question.id },
      user.sub,
    );
    if (status === 'published' && question.status !== 'published') {
      await this.outbox.publish(
        'question.created',
        { questionId: question.id, authorId: question.authorId, eventId: `question:${question.id}` },
        user.sub,
      );
    }
    if (dto.action === 'pass' || dto.action === 'restore') {
      await this.notify(
        question.authorId,
        'review.passed',
        '你的问题已通过审核',
        '问题已恢复公开。',
        `/qa/${question.id}`,
      );
    } else if (dto.action === 'reject') {
      await this.notify(
        question.authorId,
        'review.rejected',
        '你的问题未通过审核',
        dto.reason ?? '请修改后重新提交。',
        `/qa/${question.id}`,
      );
    }

    return {
      questionId: updated.id,
      status: updated.status,
      reviewedAt: iso(updated.reviewedAt),
      rejectReason: updated.rejectReason,
    };
  }

  // ------------------------------------------------------------------ answers

  async listAnswers(questionId: string, query: { cursor?: string; limit?: number }, user: JwtPayload) {
    const question = await this.requireVisibleQuestion(questionId, user);
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const where = { questionId: question.id, deletedAt: null };
    const [rows, total] = await Promise.all([
      this.prisma.answer.findMany({
        where,
        orderBy: [{ accepted: 'desc' }, { voteCount: 'desc' }, { createdAt: 'asc' }, { id: 'asc' }],
        skip,
        take: limit + 1,
      }),
      this.prisma.answer.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const authors = await this.authorsFor(page.map((a) => a.authorId));
    const votes = await this.prisma.answerVote.findMany({
      where: { userId: user.sub, answerId: { in: page.map((a) => a.id) } },
      select: { answerId: true },
    });
    const voted = new Set(votes.map((v) => v.answerId));

    const items = page.map((answer) =>
      this.toAnswer(answer, authors, user, {
        isAsker: question.authorId === user.sub,
        questionStatus: question.status,
        votedByMe: voted.has(answer.id),
      }),
    );

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, total);
  }

  async createAnswer(questionId: string, dto: CreateAnswerDto, user: JwtPayload, meta: RequestMeta) {
    this.assertCanWrite(user);
    const question = await this.requireVisibleQuestion(questionId, user);
    if (question.status !== 'published') {
      throw new DomainError('QA_QUESTION_INVALID_STATE', '当前问题状态不允许回答', undefined, 409);
    }

    const now = new Date();
    const [answer] = await this.prisma.$transaction([
      this.prisma.answer.create({
        data: { questionId: question.id, authorId: user.sub, body: dto.body },
      }),
      this.prisma.question.update({
        where: { id: question.id },
        data: { answerCount: { increment: 1 }, lastAnsweredAt: now },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.answer.created',
      targetType: 'qa_answer',
      targetId: answer.id,
      after: { questionId: question.id, length: dto.body.length },
      ...meta,
    });

    if (question.authorId !== user.sub) {
      await this.notify(
        question.authorId,
        'qa.answer',
        '你的问题有了新回答',
        `有人回答了「${question.title}」`,
        `/qa/${question.id}#answer-${answer.id}`,
      );
      await this.outbox.publish(
        'points.earned',
        {
          userId: user.sub,
          eventType: 'qa_answer',
          points: 3,
          eventId: `answer:${answer.id}`,
          questionId: question.id,
          answerId: answer.id,
        },
        user.sub,
      );
    }

    const authors = await this.authorsFor([answer.authorId]);
    return this.toAnswer(answer, authors, user, {
      isAsker: question.authorId === user.sub,
      questionStatus: question.status,
      votedByMe: false,
    });
  }

  async deleteAnswer(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    this.assertCanWrite(user);
    const answer = await this.prisma.answer.findUnique({ where: { id } });
    if (!answer || answer.deletedAt) return;
    const canModerate = this.can(user, 'qa.moderate');
    if (answer.authorId !== user.sub && !canModerate) {
      throw new DomainError('FORBIDDEN_ROLE', '没有删除该回答的权限', undefined, 403);
    }

    await this.prisma.$transaction([
      this.prisma.answer.update({ where: { id: answer.id }, data: { deletedAt: new Date() } }),
      this.prisma.question.updateMany({
        where: { id: answer.questionId, answerCount: { gt: 0 } },
        data: { answerCount: { decrement: 1 } },
      }),
      ...(answer.accepted
        ? [
            this.prisma.question.updateMany({
              where: { id: answer.questionId, acceptedAnswerId: answer.id },
              data: { solved: false, acceptedAnswerId: null, acceptedAt: null },
            }),
          ]
        : []),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.answer.deleted',
      targetType: 'qa_answer',
      targetId: answer.id,
      before: { questionId: answer.questionId, authorId: answer.authorId },
      ...meta,
    });
  }

  // ------------------------------------------------------------------- voting

  async vote(answerId: string, user: JwtPayload, meta: RequestMeta) {
    this.assertCanWrite(user);
    const answer = await this.prisma.answer.findUnique({ where: { id: answerId } });
    if (!answer || answer.deletedAt) {
      throw new DomainError('QA_ANSWER_NOT_FOUND', '回答不存在或已被删除', undefined, 404);
    }
    if (answer.authorId === user.sub) {
      throw new DomainError('QA_SELF_VOTE_FORBIDDEN', '不能给自己的回答投票', undefined, 422);
    }

    const existing = await this.prisma.answerVote.findUnique({
      where: { answerId_userId: { answerId: answer.id, userId: user.sub } },
    });
    if (existing) return { answerId: answer.id, voted: true, voteCount: answer.voteCount };

    const [, updated] = await this.prisma.$transaction([
      this.prisma.answerVote.create({ data: { answerId: answer.id, userId: user.sub } }),
      this.prisma.answer.update({
        where: { id: answer.id },
        data: { voteCount: { increment: 1 } },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.answer.voted',
      targetType: 'qa_answer',
      targetId: answer.id,
      after: { voteCount: updated.voteCount },
      ...meta,
    });

    return { answerId: answer.id, voted: true, voteCount: updated.voteCount };
  }

  async unvote(answerId: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    this.assertCanWrite(user);
    const answer = await this.prisma.answer.findUnique({ where: { id: answerId } });
    if (!answer || answer.deletedAt) {
      throw new DomainError('QA_ANSWER_NOT_FOUND', '回答不存在或已被删除', undefined, 404);
    }
    const existing = await this.prisma.answerVote.findUnique({
      where: { answerId_userId: { answerId: answer.id, userId: user.sub } },
    });
    if (!existing) return;

    await this.prisma.$transaction([
      this.prisma.answerVote.delete({ where: { id: existing.id } }),
      this.prisma.answer.updateMany({
        where: { id: answer.id, voteCount: { gt: 0 } },
        data: { voteCount: { decrement: 1 } },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'qa.answer.unvoted',
      targetType: 'qa_answer',
      targetId: answer.id,
      ...meta,
    });
  }

  // ----------------------------------------------------------------- accepting

  async acceptAnswer(answerId: string, user: JwtPayload, meta: RequestMeta) {
    this.assertCanWrite(user);
    const result = await this.prisma.$transaction(async (tx) => {
      const answer = await tx.answer.findUnique({ where: { id: answerId } });
      if (!answer || answer.deletedAt) {
        throw new DomainError('QA_ANSWER_NOT_FOUND', '回答不存在或已被删除', undefined, 404);
      }
      // 行锁问题，串行化并发采纳/改选
      await tx.$queryRaw`SELECT id FROM questions WHERE id = ${answer.questionId} FOR UPDATE`;
      const question = await tx.question.findUnique({ where: { id: answer.questionId } });
      if (!question || question.deletedAt) {
        throw new DomainError('QA_QUESTION_NOT_FOUND', '问题不存在或已被删除', undefined, 404);
      }
      if (question.authorId !== user.sub) {
        throw new DomainError('QA_ACCEPT_FORBIDDEN', '只有提问人可以采纳回答', undefined, 403);
      }
      if (question.status !== 'published') {
        throw new DomainError('QA_QUESTION_INVALID_STATE', '当前问题状态不允许采纳', undefined, 409);
      }
      if (question.acceptedAnswerId === answer.id) {
        return {
          questionId: question.id,
          answerId: answer.id,
          solved: question.solved,
          acceptedAnswerId: question.acceptedAnswerId,
          acceptedAt: iso(question.acceptedAt),
          pointsAwarded: 0,
          firstAccept: false,
          previousAnswerId: null as string | null,
          answerAuthorId: answer.authorId,
          changed: false,
        };
      }

      const previousAnswerId = question.acceptedAnswerId;
      const firstAccept = !question.solved;
      const now = new Date();

      if (previousAnswerId) {
        await tx.answer.updateMany({
          where: { id: previousAnswerId },
          data: { accepted: false },
        });
      }
      await tx.answer.update({ where: { id: answer.id }, data: { accepted: true } });
      const updated = await tx.question.update({
        where: { id: question.id },
        data: {
          solved: true,
          acceptedAnswerId: answer.id,
          acceptedAt: now,
        },
      });

      return {
        questionId: updated.id,
        answerId: answer.id,
        solved: updated.solved,
        acceptedAnswerId: updated.acceptedAnswerId,
        acceptedAt: iso(updated.acceptedAt),
        pointsAwarded: firstAccept && answer.authorId !== user.sub ? 10 : 0,
        firstAccept,
        previousAnswerId,
        answerAuthorId: answer.authorId,
        changed: true,
      };
    });

    if (result.changed) {
      await this.audit.record({
        actorId: user.sub,
        action: result.firstAccept ? 'qa.answer.accepted' : 'qa.answer.reaccepted',
        targetType: 'qa_question',
        targetId: result.questionId,
        after: {
          answerId: result.answerId,
          previousAnswerId: result.previousAnswerId,
          acceptedAt: result.acceptedAt,
        },
        ...meta,
      });
      await this.outbox.publish(
        'search.reindex',
        { type: 'qa_question', action: 'upsert', id: result.questionId, acceptedAnswerId: result.answerId },
        user.sub,
      );
      if (result.firstAccept) {
        await this.outbox.publish(
          'answer.accepted',
          { questionId: result.questionId, answerId: result.answerId, askerId: user.sub },
          user.sub,
        );
        if (result.pointsAwarded > 0) {
          await this.outbox.publish(
            'points.earned',
            {
              userId: result.answerAuthorId,
              eventType: 'qa_answer_accepted',
              points: 10,
              eventId: `accept:${result.questionId}`,
              questionId: result.questionId,
              answerId: result.answerId,
            },
            user.sub,
          );
        }
        if (result.answerAuthorId !== user.sub) {
          await this.notify(
            result.answerAuthorId,
            'qa.accepted',
            '你的回答被采纳了',
            '提问人采纳了你的回答，谢谢你的帮助。',
            `/qa/${result.questionId}#answer-${result.answerId}`,
          );
        }
      }
    }

    return {
      questionId: result.questionId,
      answerId: result.answerId,
      solved: result.solved,
      acceptedAnswerId: result.acceptedAnswerId,
      acceptedAt: result.acceptedAt,
      pointsAwarded: result.pointsAwarded,
    };
  }

  // ------------------------------------------------------------------- helpers

  private async requireVisibleQuestion(id: string, user: JwtPayload) {
    const question = await this.prisma.question.findUnique({ where: { id } });
    if (!question || question.deletedAt) {
      throw new DomainError('QA_QUESTION_NOT_FOUND', '问题不存在或已被删除', undefined, 404);
    }
    const canModerate = this.can(user, 'qa.moderate');
    const isAuthor = question.authorId === user.sub;
    const visible =
      question.status === 'published' ||
      ((question.status === 'pending' || question.status === 'rejected') && (isAuthor || canModerate)) ||
      (question.status === 'archived' && canModerate);
    if (!visible) {
      throw new DomainError('QA_QUESTION_NOT_FOUND', '问题不存在或已被删除', undefined, 404);
    }
    return question;
  }

  private async bumpView(questionId: string, current: number, userId: string): Promise<number> {
    const key = `qa:view:${userId}:${questionId}`;
    try {
      const seen = await this.redis.get(key);
      if (seen) return current;
      await this.redis.set(key, '1', 30 * 60);
      const updated = await this.prisma.question.update({
        where: { id: questionId },
        data: { viewCount: { increment: 1 } },
        select: { viewCount: true },
      });
      return updated.viewCount;
    } catch {
      return current;
    }
  }

  private async stats() {
    const [totalQuestions, solvedCount] = await Promise.all([
      this.prisma.question.count({ where: { deletedAt: null, status: 'published' } }),
      this.prisma.question.count({ where: { deletedAt: null, status: 'published', solved: true } }),
    ]);

    let avgFirstAnswerMinutes: number | null = null;
    try {
      const rows = await this.prisma.$queryRaw<Array<{ avg_minutes: number | string | null }>>`
        SELECT AVG(EXTRACT(EPOCH FROM (fa.first_at - q.created_at)) / 60) AS avg_minutes
        FROM questions q
        JOIN (
          SELECT question_id, MIN(created_at) AS first_at
          FROM answers
          WHERE deleted_at IS NULL
          GROUP BY question_id
        ) fa ON fa.question_id = q.id
        WHERE q.deleted_at IS NULL
          AND q.status = 'published'
          AND q.created_at >= now() - interval '90 days'
      `;
      const raw = rows[0]?.avg_minutes;
      avgFirstAnswerMinutes = raw === null || raw === undefined ? null : Math.round(Number(raw));
    } catch {
      avgFirstAnswerMinutes = null;
    }

    return {
      totalQuestions,
      solvedCount,
      solveRate: totalQuestions === 0 ? 0 : Number((solvedCount / totalQuestions).toFixed(3)),
      avgFirstAnswerMinutes,
    };
  }

  private async similarFor(title: string, tags: string[], excludeId?: string) {
    const trimmed = title.trim();
    if (trimmed.length < 5) return [] as Array<{
      id: string;
      title: string;
      excerpt: string;
      solved: boolean;
      answerCount: number;
      similarity: number;
    }>;

    const probe = trimmed.slice(0, 6);
    const rows = await this.prisma.question.findMany({
      where: {
        deletedAt: null,
        status: 'published',
        ...(excludeId ? { id: { not: excludeId } } : {}),
        OR: [
          { title: { contains: probe, mode: 'insensitive' } },
          ...(tags.length ? [{ tags: { hasSome: tags } }] : []),
        ],
      },
      orderBy: [{ answerCount: 'desc' }, { createdAt: 'desc' }],
      take: 12,
    });

    const charSet = new Set(trimmed.replace(/\s+/g, ''));
    const scored = rows.map((row) => {
      const overlap = [...new Set(row.title.replace(/\s+/g, ''))].filter((ch) => charSet.has(ch)).length;
      const tagOverlap = row.tags.filter((tag) => tags.includes(tag)).length;
      const similarity = Math.min(
        0.99,
        Number((overlap / Math.max(charSet.size, 1) + tagOverlap * 0.15).toFixed(2)),
      );
      return {
        id: row.id,
        title: row.title,
        excerpt: excerptOf(row.body),
        solved: row.solved,
        answerCount: row.answerCount,
        similarity,
      };
    });

    return scored.sort((a, b) => b.similarity - a.similarity).slice(0, 3);
  }

  private toQuestionSummary(
    question: {
      id: string;
      title: string;
      body: string;
      status: string;
      solved: boolean;
      tags: string[];
      authorId: string;
      answerCount: number;
      viewCount: number;
      createdAt: Date;
      lastAnsweredAt: Date | null;
      acceptedAt: Date | null;
      acceptedAnswerId: string | null;
    },
    authors: Map<string, QaAuthor>,
    user: JwtPayload,
  ) {
    const isAuthor = question.authorId === user.sub;
    const canModerate = this.can(user, 'qa.moderate');
    return {
      id: question.id,
      title: question.title,
      excerpt: excerptOf(question.body),
      status: question.status,
      solved: question.solved,
      tags: question.tags,
      author: authors.get(question.authorId) ?? { id: question.authorId, name: '同事', dept: '', avatarUrl: null },
      answerCount: question.answerCount,
      viewCount: question.viewCount,
      createdAt: question.createdAt.toISOString(),
      lastAnsweredAt: iso(question.lastAnsweredAt),
      acceptedAt: iso(question.acceptedAt),
      canEdit: isAuthor || canModerate,
      canDelete: isAuthor || canModerate,
    };
  }

  private toAnswer(
    answer: {
      id: string;
      questionId: string;
      body: string;
      authorId: string;
      voteCount: number;
      accepted: boolean;
      createdAt: Date;
      updatedAt: Date;
    },
    authors: Map<string, QaAuthor>,
    user: JwtPayload,
    context: { isAsker: boolean; questionStatus: string; votedByMe: boolean },
  ) {
    const canModerate = this.can(user, 'qa.moderate');
    return {
      id: answer.id,
      questionId: answer.questionId,
      body: answer.body,
      author: authors.get(answer.authorId) ?? { id: answer.authorId, name: '同事', dept: '', avatarUrl: null },
      voteCount: answer.voteCount,
      accepted: answer.accepted,
      votedByMe: context.votedByMe,
      canAccept:
        context.isAsker && context.questionStatus === 'published' && !answer.accepted,
      canDelete: answer.authorId === user.sub || canModerate,
      createdAt: answer.createdAt.toISOString(),
      updatedAt: answer.updatedAt.toISOString(),
    };
  }

  private async authorsFor(ids: string[]): Promise<Map<string, QaAuthor>> {
    const map = new Map<string, QaAuthor>();
    const users = await this.directory.usersByIds(ids);
    for (const [id, summary] of users) {
      map.set(id, {
        id,
        name: summary.name,
        dept: summary.deptName ?? '',
        avatarUrl: null,
      });
    }
    return map;
  }

  private can(user: JwtPayload, permission: Permission): boolean {
    return user.permissions?.includes(permission) ?? false;
  }

  /** CEO 只读：可浏览，但不提问/回答/投票/采纳。 */
  private assertCanWrite(user: JwtPayload): void {
    if (user.role === 'ceo') {
      throw new DomainError('FORBIDDEN_ROLE', '当前角色仅可浏览问答', undefined, 403);
    }
  }

  private async notify(userId: string, type: string, title: string, body: string, link: string) {
    try {
      await this.prisma.notification.create({
        data: {
          userId,
          type,
          title,
          body,
          link,
          dedupeKey: `${type}:${userId}:${link}`,
        },
      });
    } catch {
      /* 通知失败不阻断主流程 */
    }
  }
}
