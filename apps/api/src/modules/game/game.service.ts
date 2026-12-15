import { Injectable, Logger } from '@nestjs/common';
import { Prisma, type GameAttempt, type GameQuestion } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { PrismaService } from '../../infra/prisma.service';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, parseLimit } from '../../common/pagination';
import type { CreateQuestionDto, SubmitAttemptDto, UpdateQuestionDto } from './dto';

const QUIZ_CODE = 'onboarding';
const QUIZ_TITLE = '新员工入职闯关';
const QUIZ_SUBTITLE = '6 关，答完就知道第一周该找谁';
const QUIZ_ESTIMATED_MINUTES = 5;
const ATTEMPT_TTL_MS = 30 * 60 * 1000;
const MAX_DURATION_MS = 30 * 60 * 1000;
const POINTS_PER_CORRECT = 5;

type GameBadge = 'island_master' | 'veteran_newcomer' | 'qualified' | 'just_landed';

const BADGE_NAMES: Record<GameBadge, string> = {
  island_master: '半岛通',
  veteran_newcomer: '老练新人',
  qualified: '入门合格',
  just_landed: '刚落地',
};

interface StoredAnswer {
  questionId: string;
  selectedIndex: number;
  /** 提交时的题目快照，题库后续修改/归档不影响历史解析。 */
  prompt?: string;
  options?: string[];
  correctIndex?: number;
  explanation?: string | null;
}

export interface QuestionView {
  id: string;
  level: number;
  prompt: string;
  options: string[];
}

interface AdminQuestionView {
  id: string;
  quizCode: string;
  level: number;
  prompt: string;
  options: string[];
  answerIndex: number;
  explanation: string | null;
  status: string;
  sort: number;
  version: number;
  updatedAt: string;
}

interface AttemptBest {
  correctCount: number;
  totalCount: number;
  durationMs: number;
  badge: GameBadge;
}

export interface LeaderboardEntry {
  rank: number;
  user: { id: string; displayName: string; avatarUrl: string | null; avatarKey: string | null };
  bestCorrect: number;
  bestDurationMs: number;
  badge: GameBadge;
}

function toOptions(value: Prisma.JsonValue): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? ''));
}

function toStoredAnswers(value: Prisma.JsonValue | null): StoredAnswer[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Prisma.JsonObject => !!item && typeof item === 'object' && !Array.isArray(item))
    .map((item) => ({
      questionId: String(item.questionId ?? ''),
      selectedIndex: Number(item.selectedIndex ?? -1),
      prompt: typeof item.prompt === 'string' ? item.prompt : undefined,
      options: Array.isArray(item.options) ? item.options.map((o) => String(o ?? '')) : undefined,
      correctIndex: typeof item.correctIndex === 'number' ? item.correctIndex : undefined,
      explanation: typeof item.explanation === 'string' ? item.explanation : null,
    }))
    .filter((item) => item.questionId !== '');
}

function badgeFor(correctCount: number): GameBadge {
  if (correctCount >= 6) return 'island_master';
  if (correctCount >= 5) return 'veteran_newcomer';
  if (correctCount >= 3) return 'qualified';
  return 'just_landed';
}

function durationOf(attempt: Pick<GameAttempt, 'startedAt' | 'submittedAt'>): number {
  if (!attempt.submittedAt) return 0;
  const ms = attempt.submittedAt.getTime() - attempt.startedAt.getTime();
  return Math.min(MAX_DURATION_MS, Math.max(0, ms));
}

/** 新员工闯关：题库、答题会话、判分、排行榜。 */
@Injectable()
export class GameService {
  private readonly logger = new Logger('GameService');

  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
  ) {}

  // ---------------- 题库（C1） ----------------

  async questions(userId: string) {
    const questions = await this.publishedQuestions();
    if (questions.length === 0) {
      throw new DomainError('GAME_QUESTION_NOT_FOUND', '题库准备中，稍后再来', undefined, 404);
    }
    const best = await this.bestForTotal(userId);
    return {
      quizCode: QUIZ_CODE,
      title: QUIZ_TITLE,
      subtitle: QUIZ_SUBTITLE,
      questionCount: questions.length,
      estimatedMinutes: QUIZ_ESTIMATED_MINUTES,
      best,
      questions: questions.map((q, index) => this.toPublicQuestion(q, index)),
    };
  }

  // ---------------- 开始（C2） ----------------

  async start(userId: string, quizCode = QUIZ_CODE) {
    if (quizCode !== QUIZ_CODE) {
      throw new DomainError('GAME_QUESTION_NOT_FOUND', '题库不存在或尚未发布', undefined, 404);
    }
    const questions = await this.publishedQuestions();
    if (questions.length === 0) {
      throw new DomainError('GAME_QUESTION_NOT_FOUND', '题库准备中，稍后再来', undefined, 404);
    }

    const existing = await this.prisma.gameAttempt.findFirst({
      where: { userId, status: 'in_progress' },
      orderBy: { startedAt: 'desc' },
    });
    if (existing && !this.isExpired(existing)) {
      return this.attemptEnvelope(existing, questions);
    }
    if (existing) {
      await this.prisma.gameAttempt.update({
        where: { id: existing.id },
        data: { status: 'abandoned' },
      });
    }
    await this.prisma.gameAttempt.updateMany({
      where: { userId, status: 'in_progress' },
      data: { status: 'abandoned' },
    });

    const created = await this.prisma.gameAttempt.create({
      data: { id: randomUUID(), userId, status: 'in_progress', startedAt: new Date() },
    });

    await this.audit.record({
      actorId: userId,
      action: 'game.started',
      targetType: 'game_attempt',
      targetId: created.id,
      after: { quizCode: QUIZ_CODE, questionCount: questions.length },
    });

    return this.attemptEnvelope(created, questions);
  }

  // ---------------- 提交（C3） ----------------

  async submit(userId: string, attemptId: string, dto: SubmitAttemptDto) {
    const attempt = await this.prisma.gameAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt) {
      throw new DomainError('GAME_ATTEMPT_NOT_FOUND', '闯关记录不存在', undefined, 404);
    }
    if (attempt.userId !== userId) {
      throw new DomainError('FORBIDDEN_ROLE', '不能提交他人的闯关记录', undefined, 403);
    }
    if (attempt.status !== 'in_progress') {
      throw new DomainError('CONFLICT_DUPLICATE', '本次闯关已结束，请重新开始', undefined, 409);
    }
    if (this.isExpired(attempt)) {
      await this.prisma.gameAttempt.update({
        where: { id: attempt.id },
        data: { status: 'abandoned' },
      });
      throw new DomainError('CONFLICT_DUPLICATE', '本次闯关已超时，请重新开始', undefined, 409);
    }

    const questions = await this.publishedQuestions();
    if (questions.length === 0) {
      throw new DomainError('GAME_QUESTION_NOT_FOUND', '题库准备中，稍后再来', undefined, 404);
    }

    const byId = new Map(questions.map((q) => [q.id, q]));
    const seen = new Set<string>();
    for (const answer of dto.answers) {
      if (!byId.has(answer.questionId)) {
        throw new DomainError(
          'VALIDATION_FAILED',
          '提交的答案包含无效题目',
          { questionId: answer.questionId },
          422,
        );
      }
      if (seen.has(answer.questionId)) {
        throw new DomainError(
          'VALIDATION_FAILED',
          '同一题只能提交一次答案',
          { questionId: answer.questionId },
          422,
        );
      }
      seen.add(answer.questionId);
    }
    if (seen.size !== questions.length) {
      throw new DomainError(
        'VALIDATION_FAILED',
        '请完成全部题目后再提交',
        { expected: questions.length, received: seen.size },
        422,
      );
    }

    const stored: StoredAnswer[] = dto.answers.map((a) => {
      const question = byId.get(a.questionId)!;
      return {
        questionId: a.questionId,
        selectedIndex: a.selectedIndex,
        prompt: question.stem,
        options: toOptions(question.options),
        correctIndex: question.answerIndex,
        explanation: question.explanation,
      };
    });
    const correctCount = stored.reduce((sum, answer) => {
      const question = byId.get(answer.questionId);
      return question && question.answerIndex === answer.selectedIndex ? sum + 1 : sum;
    }, 0);

    const submittedAt = new Date();
    const durationMs = Math.min(
      MAX_DURATION_MS,
      Math.max(
        Math.max(0, submittedAt.getTime() - attempt.startedAt.getTime()),
        Math.max(0, dto.durationMs ?? 0),
      ),
    );
    const bestBefore = await this.bestCorrect(userId);
    const bestAfter = Math.max(bestBefore, correctCount);
    const badge = badgeFor(correctCount);
    const pointsEarned = Math.max(0, bestAfter - bestBefore) * POINTS_PER_CORRECT;

    const updated = await this.prisma.$transaction(async (tx) => {
      // 条件更新保证同一 attempt 只判分一次；并发重复提交直接 409。
      const guard = await tx.gameAttempt.updateMany({
        where: { id: attempt.id, status: 'in_progress' },
        data: {
          status: 'submitted',
          answers: stored as unknown as Prisma.InputJsonValue,
          correctCount,
          score: correctCount,
          bestBefore,
          bestAfter,
          submittedAt,
        },
      });
      if (guard.count === 0) {
        throw new DomainError('CONFLICT_DUPLICATE', '本次闯关已结束，请重新开始', undefined, 409);
      }
      const row = await tx.gameAttempt.findUniqueOrThrow({ where: { id: attempt.id } });
      await this.publishInTx(tx, 'points.earned', {
        eventType: 'game_completed',
        eventId: `game:${row.id}`,
        attemptId: row.id,
        userId,
        correctCount,
        totalCount: questions.length,
        bestBefore,
        bestAfter,
        points: pointsEarned,
      }, userId);
      return row;
    });

    await this.audit.record({
      actorId: userId,
      action: 'game.submitted',
      targetType: 'game_attempt',
      targetId: updated.id,
      after: { correctCount, totalCount: questions.length, badge, points: pointsEarned },
    });

    return {
      id: updated.id,
      status: updated.status,
      correctCount,
      totalCount: questions.length,
      durationMs,
      badge,
      badgeName: BADGE_NAMES[badge],
      pointsEarned,
      bestBefore,
      bestAfter,
      submittedAt: submittedAt.toISOString(),
      canShare: true,
    };
  }

  // ---------------- 结果（C4） ----------------

  async attempt(userId: string, attemptId: string) {
    const attempt = await this.prisma.gameAttempt.findUnique({ where: { id: attemptId } });
    if (!attempt) {
      throw new DomainError('GAME_ATTEMPT_NOT_FOUND', '闯关记录不存在', undefined, 404);
    }
    if (attempt.userId !== userId) {
      throw new DomainError('FORBIDDEN_ROLE', '不能查看他人的闯关记录', undefined, 403);
    }
    const questions = await this.publishedQuestions();
    const byId = new Map(questions.map((q) => [q.id, q]));
    const stored = toStoredAnswers(attempt.answers);
    const answers = stored.map((answer) => {
      const question = byId.get(answer.questionId);
      const correctIndex = question?.answerIndex ?? answer.correctIndex ?? null;
      return {
        questionId: answer.questionId,
        selectedIndex: answer.selectedIndex,
        correctIndex,
        correct: correctIndex !== null && correctIndex === answer.selectedIndex,
        explanation: question?.explanation ?? answer.explanation ?? null,
        prompt: question?.stem ?? answer.prompt ?? null,
        options: question ? toOptions(question.options) : answer.options ?? [],
      };
    });
    const correctCount =
      attempt.status === 'submitted'
        ? attempt.correctCount
        : answers.filter((a) => a.correct).length;
    const totalCount = Math.max(answers.length, questions.length);
    const badge = badgeFor(correctCount);
    return {
      id: attempt.id,
      quizCode: QUIZ_CODE,
      status: attempt.status,
      correctCount,
      totalCount,
      durationMs: durationOf(attempt),
      badge,
      badgeName: BADGE_NAMES[badge],
      answers,
      sharePostId: null,
      startedAt: attempt.startedAt.toISOString(),
      submittedAt: attempt.submittedAt?.toISOString() ?? null,
    };
  }

  // ---------------- 我的记录（C4 辅助） ----------------

  async mine(userId: string, limitRaw: unknown) {
    const limit = parseLimit(limitRaw, 20, 100);
    const [rows, questions] = await Promise.all([
      this.prisma.gameAttempt.findMany({
        where: { userId },
        orderBy: [{ startedAt: 'desc' }, { id: 'desc' }],
        take: limit,
      }),
      this.publishedQuestions(),
    ]);
    const totalCount = questions.length || 6;
    const best = await this.bestFor(userId, totalCount);
    return {
      best,
      items: rows.map((row) => ({
        id: row.id,
        status: row.status,
        correctCount: row.correctCount,
        totalCount,
        durationMs: durationOf(row),
        badge: row.status === 'submitted' ? badgeFor(row.correctCount) : null,
        badgeName: row.status === 'submitted' ? BADGE_NAMES[badgeFor(row.correctCount)] : null,
        startedAt: row.startedAt.toISOString(),
        submittedAt: row.submittedAt?.toISOString() ?? null,
      })),
    };
  }

  // ---------------- 排行榜（C5） ----------------

  async leaderboard(limitRaw: unknown): Promise<{
    items: LeaderboardEntry[];
    nextCursor: null;
    total: number;
  }> {
    const limit = Math.min(50, parseLimit(limitRaw, 10, 50));
    const rows = await this.prisma.gameAttempt.findMany({
      where: { status: 'submitted' },
      orderBy: [{ correctCount: 'desc' }, { submittedAt: 'asc' }],
      take: 5000,
    });

    const bestByUser = new Map<string, GameAttempt>();
    for (const row of rows) {
      if (!row.submittedAt) continue;
      const current = bestByUser.get(row.userId);
      if (!current || this.isBetter(row, current)) bestByUser.set(row.userId, row);
    }

    const ranked = [...bestByUser.values()]
      .sort((a, b) => {
        if (b.correctCount !== a.correctCount) return b.correctCount - a.correctCount;
        if (durationOf(a) !== durationOf(b)) return durationOf(a) - durationOf(b);
        return (a.submittedAt?.getTime() ?? 0) - (b.submittedAt?.getTime() ?? 0);
      })
      .slice(0, limit);

    const directory = await this.directory.usersByIds(ranked.map((row) => row.userId));
    const items: LeaderboardEntry[] = ranked.map((row, index) => {
      const user = directory.get(row.userId);
      return {
        rank: index + 1,
        user: {
          id: row.userId,
          displayName: user?.name ?? '同事',
          avatarUrl: null,
          avatarKey: user?.avatarKey ?? null,
        },
        bestCorrect: row.correctCount,
        bestDurationMs: durationOf(row),
        badge: badgeFor(row.correctCount),
      };
    });
    return { items, nextCursor: null, total: bestByUser.size };
  }

  // ---------------- 管理端题库（C6 + CRUD） ----------------

  async adminList(query: { status?: string; cursor?: string; limit?: unknown }) {
    const limit = parseLimit(query.limit, 20, 100);
    const cursor = decodeCursor<{ sort: number; id: string }>(query.cursor);
    if (query.status && !['all', 'draft', 'published', 'archived'].includes(query.status)) {
      throw new DomainError('VALIDATION_FAILED', '题库状态筛选不合法', { status: query.status }, 422);
    }
    const status = query.status && query.status !== 'all' ? query.status : undefined;
    const where: Prisma.GameQuestionWhereInput = {
      ...(status ? { status } : {}),
      ...(cursor
        ? { OR: [{ sort: { gt: cursor.sort } }, { sort: cursor.sort, id: { gt: cursor.id } }] }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.prisma.gameQuestion.findMany({
        where,
        orderBy: [{ sort: 'asc' }, { id: 'asc' }],
        take: limit + 1,
      }),
      this.prisma.gameQuestion.count({ where: status ? { status } : {} }),
    ]);
    const page = rows.slice(0, limit);
    const last = page[page.length - 1];
    return {
      items: page.map((row) => this.toAdminQuestion(row)),
      nextCursor:
        rows.length > limit && last ? encodeCursor({ sort: last.sort, id: last.id }) : null,
      total,
    };
  }

  async adminCreate(userId: string, dto: CreateQuestionDto): Promise<AdminQuestionView> {
    const maxSort = await this.prisma.gameQuestion.aggregate({ _max: { sort: true } });
    const sort = dto.sort ?? (maxSort._max.sort ?? 0) + 1;
    const created = await this.prisma.gameQuestion.create({
      data: {
        id: randomUUID(),
        stem: dto.stem.trim(),
        options: dto.options as unknown as Prisma.InputJsonValue,
        answerIndex: dto.answerIndex,
        explanation: dto.explanation?.trim() || null,
        status: dto.status ?? 'published',
        sort,
      },
    });
    await this.audit.record({
      actorId: userId,
      action: 'game.question.changed',
      targetType: 'game_question',
      targetId: created.id,
      after: { sort: created.sort, status: created.status, answerIndex: created.answerIndex },
    });
    return this.toAdminQuestion(created);
  }

  async adminUpdate(userId: string, id: string, dto: UpdateQuestionDto): Promise<AdminQuestionView> {
    const before = await this.prisma.gameQuestion.findUnique({ where: { id } });
    if (!before) {
      throw new DomainError('GAME_QUESTION_NOT_FOUND', '题目不存在', undefined, 404);
    }
    const updated = await this.prisma.gameQuestion.update({
      where: { id },
      data: {
        ...(dto.stem !== undefined ? { stem: dto.stem.trim() } : {}),
        ...(dto.options !== undefined
          ? { options: dto.options as unknown as Prisma.InputJsonValue }
          : {}),
        ...(dto.answerIndex !== undefined ? { answerIndex: dto.answerIndex } : {}),
        ...(dto.explanation !== undefined ? { explanation: dto.explanation.trim() || null } : {}),
        ...(dto.status !== undefined ? { status: dto.status } : {}),
        ...(dto.sort !== undefined ? { sort: dto.sort } : {}),
      },
    });
    await this.audit.record({
      actorId: userId,
      action: 'game.question.changed',
      targetType: 'game_question',
      targetId: id,
      before: { sort: before.sort, status: before.status, answerIndex: before.answerIndex },
      after: { sort: updated.sort, status: updated.status, answerIndex: updated.answerIndex },
    });
    return this.toAdminQuestion(updated);
  }

  async adminArchive(userId: string, id: string): Promise<void> {
    const before = await this.prisma.gameQuestion.findUnique({ where: { id } });
    if (!before) {
      throw new DomainError('GAME_QUESTION_NOT_FOUND', '题目不存在', undefined, 404);
    }
    if (before.status === 'archived') return;
    await this.prisma.gameQuestion.update({ where: { id }, data: { status: 'archived' } });
    await this.audit.record({
      actorId: userId,
      action: 'game.question.changed',
      targetType: 'game_question',
      targetId: id,
      before: { status: before.status },
      after: { status: 'archived' },
    });
  }

  // ---------------- 内部 ----------------

  private async publishedQuestions(): Promise<GameQuestion[]> {
    return this.prisma.gameQuestion.findMany({
      where: { status: 'published' },
      orderBy: [{ sort: 'asc' }, { id: 'asc' }],
      take: 6,
    });
  }

  private toPublicQuestion(question: GameQuestion, index: number): QuestionView {
    return {
      id: question.id,
      level: question.sort > 0 ? question.sort : index + 1,
      prompt: question.stem,
      options: toOptions(question.options),
    };
  }

  private toAdminQuestion(question: GameQuestion): AdminQuestionView {
    return {
      id: question.id,
      quizCode: QUIZ_CODE,
      level: question.sort,
      prompt: question.stem,
      options: toOptions(question.options),
      answerIndex: question.answerIndex,
      explanation: question.explanation,
      status: question.status,
      sort: question.sort,
      version: 1,
      updatedAt: question.updatedAt.toISOString(),
    };
  }

  private attemptEnvelope(attempt: GameAttempt, questions: GameQuestion[]) {
    return {
      id: attempt.id,
      quizCode: QUIZ_CODE,
      quizVersion: 1,
      status: attempt.status,
      startedAt: attempt.startedAt.toISOString(),
      expiresAt: new Date(attempt.startedAt.getTime() + ATTEMPT_TTL_MS).toISOString(),
      totalCount: questions.length,
      questions: questions.map((q, index) => this.toPublicQuestion(q, index)),
    };
  }

  private isExpired(attempt: Pick<GameAttempt, 'startedAt'>): boolean {
    return Date.now() - attempt.startedAt.getTime() > ATTEMPT_TTL_MS;
  }

  private isBetter(candidate: GameAttempt, current: GameAttempt): boolean {
    if (candidate.correctCount !== current.correctCount) {
      return candidate.correctCount > current.correctCount;
    }
    const candidateDuration = durationOf(candidate);
    const currentDuration = durationOf(current);
    if (candidateDuration !== currentDuration) return candidateDuration < currentDuration;
    return (candidate.submittedAt?.getTime() ?? 0) < (current.submittedAt?.getTime() ?? 0);
  }

  private async bestCorrect(userId: string): Promise<number> {
    const result = await this.prisma.gameAttempt.aggregate({
      where: { userId, status: 'submitted' },
      _max: { correctCount: true },
    });
    return result._max.correctCount ?? 0;
  }

  private async bestFor(userId: string, totalCount: number): Promise<AttemptBest | null> {
    const rows = await this.prisma.gameAttempt.findMany({
      where: { userId, status: 'submitted' },
      orderBy: [{ correctCount: 'desc' }, { submittedAt: 'asc' }],
      take: 50,
    });
    if (rows.length === 0) return null;
    const usable = rows.filter((row) => !!row.submittedAt);
    if (usable.length === 0) return null;
    const best = usable.reduce((acc, row) => (this.isBetter(row, acc) ? row : acc), usable[0]);
    return {
      correctCount: best.correctCount,
      totalCount,
      durationMs: durationOf(best),
      badge: badgeFor(best.correctCount),
    };
  }

  private async bestForTotal(userId: string): Promise<AttemptBest | null> {
    const questions = await this.publishedQuestions();
    return this.bestFor(userId, questions.length || 6);
  }

  private async publishInTx(
    tx: Prisma.TransactionClient,
    eventType: string,
    data: Record<string, unknown>,
    actorId?: string | null,
  ): Promise<void> {
    const envelope = {
      eventId: randomUUID(),
      eventType,
      version: 1,
      occurredAt: new Date().toISOString(),
      actorId: actorId ?? null,
      data,
    };
    await tx.outbox.create({
      data: {
        id: randomUUID(),
        eventType,
        payload: envelope as unknown as Prisma.InputJsonValue,
        status: 'pending',
      },
    });
    this.logger.debug(`outbox ${eventType} queued`);
  }
}
