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
  CommentListQueryDto,
  CreateCommentDto,
  CreateForumPostDto,
  ForumPostListQueryDto,
  PinPostDto,
  ReviewListQueryDto,
  ReviewPassDto,
  ReviewRejectDto,
  SetLikeDto,
  UpdateForumPostDto,
} from './dto';

interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

interface ForumAuthor {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

interface CursorState {
  skip: number;
  [key: string]: unknown;
}

const REVIEW_TARGET_TYPES = ['forum_post', 'qa_question', 'kbar_post', 'kbar_apply'] as const;
type ReviewTargetType = (typeof REVIEW_TARGET_TYPES)[number];

const REVIEW_PREFIX = 'rev_';
const MAX_PINNED_PER_BOARD = 3;
const SLA_MS = 24 * 60 * 60 * 1000;
const MENTION_RE = /@([一-龥A-Za-z0-9_-]{1,20})/g;

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function excerptOf(text: string, max = 120): string {
  const plain = text.replace(/\s+/g, ' ').trim();
  return plain.length > max ? `${plain.slice(0, max)}…` : plain;
}

function encodeReviewId(targetType: string, targetId: string): string {
  return `${REVIEW_PREFIX}${Buffer.from(`${targetType}:${targetId}`, 'utf8').toString('base64url')}`;
}

function decodeReviewId(id: string): { targetType: ReviewTargetType; targetId: string } {
  if (!id.startsWith(REVIEW_PREFIX)) {
    throw new DomainError('ADMIN_REVIEW_NOT_FOUND', '审核任务不存在', undefined, 404);
  }
  let decoded = '';
  try {
    decoded = Buffer.from(id.slice(REVIEW_PREFIX.length), 'base64url').toString('utf8');
  } catch {
    throw new DomainError('ADMIN_REVIEW_NOT_FOUND', '审核任务不存在', undefined, 404);
  }
  const idx = decoded.indexOf(':');
  const targetType = decoded.slice(0, idx);
  const targetId = decoded.slice(idx + 1);
  if (idx <= 0 || !targetId || !(REVIEW_TARGET_TYPES as readonly string[]).includes(targetType)) {
    throw new DomainError('ADMIN_REVIEW_NOT_FOUND', '审核任务不存在', undefined, 404);
  }
  return { targetType: targetType as ReviewTargetType, targetId };
}

function normalizeTags(tags?: string[]): string[] | undefined {
  if (tags === undefined) return undefined;
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of tags) {
    const tag = raw.trim();
    if (!tag || seen.has(tag)) continue;
    seen.add(tag);
    result.push(tag);
  }
  if (result.length > 5) {
    throw new DomainError('FORUM_POST_VALIDATION_FAILED', '标签最多 5 个', undefined, 422);
  }
  return result;
}

@Injectable()
export class ForumService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly outbox: OutboxService,
  ) {}

  // -------------------------------------------------------------------- posts

  async listPosts(query: ForumPostListQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const canModerate = this.can(user, 'forum.post.moderate');

    let status = query.status ?? 'published';
    if (status === 'draft' && !query.mine) status = 'published';
    if (status === 'all') status = 'all';

    const base: Prisma.ForumPostWhereInput = {
      deletedAt: null,
      ...(query.board && query.board !== 'all' ? { board: query.board } : {}),
      ...(query.tag ? { tags: { has: query.tag } } : {}),
      ...(query.mine ? { authorId: user.sub } : {}),
    };

    let where: Prisma.ForumPostWhereInput;
    if (status === 'published') {
      where = { ...base, status: 'published' };
    } else if (status === 'all') {
      where = canModerate
        ? user.role === 'admin'
          ? base
          : {
              ...base,
              OR: [
                { status: { in: ['published', 'pending', 'rejected'] } },
                { authorId: user.sub, status: 'draft' },
              ],
            }
        : {
            ...base,
            OR: [
              { status: 'published' },
              { authorId: user.sub, status: { in: ['draft', 'pending', 'rejected'] } },
            ],
          };
    } else if (canModerate || query.mine) {
      where = { ...base, status };
    } else {
      // 普通员工只能看自己名下的非公开内容
      where = { ...base, status, authorId: user.sub };
    }

    const orderBy: Prisma.ForumPostOrderByWithRelationInput[] =
      status === 'pending' || status === 'rejected'
        ? [{ createdAt: 'desc' }, { id: 'desc' }]
        : status === 'draft'
          ? [{ updatedAt: 'desc' }, { id: 'desc' }]
          : status === 'all'
            ? [{ pinned: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }]
            : [{ pinned: 'desc' }, { publishedAt: 'desc' }, { id: 'desc' }];

    const [rows, total] = await Promise.all([
      this.prisma.forumPost.findMany({ where, orderBy, skip, take: limit + 1 }),
      this.prisma.forumPost.count({ where }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const nextCursor = hasMore ? encodeCursor({ skip: skip + limit }) : null;
    const authors = await this.authorsFor(page.map((p) => p.authorId));
    const liked = await this.likedSet(user.sub, page.map((p) => p.id));

    const items = page.map((post) => this.toPostSummary(post, authors, liked, user));
    return pageResult(items, nextCursor, total);
  }

  async getPost(id: string, user: JwtPayload) {
    const post = await this.requireVisiblePost(id, user);
    const authors = await this.authorsFor([post.authorId]);
    const liked = await this.likedSet(user.sub, [post.id]);
    const canModerate = this.can(user, 'forum.post.moderate');
    const isAuthor = post.authorId === user.sub;
    const showRejectReason = isAuthor || canModerate;

    return {
      ...this.toPostSummary(post, authors, liked, user),
      body: post.body,
      rejectReason: showRejectReason ? post.rejectReason : null,
      editedAt: iso(post.editedAt),
      updatedAt: post.updatedAt.toISOString(),
      reviewedAt: iso(post.reviewedAt),
      canEdit: isAuthor && post.status !== 'archived',
      canDelete: isAuthor || this.can(user, 'forum.post.delete.any'),
      canModerate,
    };
  }

  async createPost(dto: CreateForumPostDto, user: JwtPayload, meta: RequestMeta) {
    const submit = dto.submit !== false;
    const isAdmin = user.role === 'admin';
    const prescreen = process.env.FORUM_PRE_MODERATION !== 'false';

    if (submit) {
      this.assertPostContent(dto.title, dto.body);
    }

    let status: string;
    if (!submit) status = 'draft';
    else if (isAdmin) status = 'published';
    else if (prescreen || dto.requestReview) status = 'pending';
    else status = 'published';

    const now = new Date();
    const tags = normalizeTags(dto.tags) ?? [];

    const post = await this.prisma.forumPost.create({
      data: {
        board: dto.board,
        title: (dto.title ?? '').trim(),
        body: (dto.body ?? '').trim(),
        authorId: user.sub,
        tags,
        status,
        publishedAt: status === 'published' ? now : null,
      },
    });

    if (status === 'pending') {
      await this.prisma.contentReview.upsert({
        where: { targetType_targetId: { targetType: 'forum_post', targetId: post.id } },
        create: {
          targetType: 'forum_post',
          targetId: post.id,
          status: 'pending',
          submittedBy: user.sub,
          reason: prescreen ? 'pre_moderation' : 'request_review',
        },
        update: {
          status: 'pending',
          submittedBy: user.sub,
          reviewerId: null,
          reason: prescreen ? 'pre_moderation' : 'request_review',
          reviewedAt: null,
        },
      });
    }

    await this.audit.record({
      actorId: user.sub,
      action: status === 'published' ? 'forum.post.published' : 'forum.post.submitted',
      targetType: 'forum_post',
      targetId: post.id,
      after: { title: post.title, status, board: post.board, requestedReview: dto.requestReview === true },
      ...meta,
    });

    if (status === 'published') {
      await this.outbox.publish(
        'post.published',
        { postId: post.id, authorId: user.sub, eventId: `forum_post:${post.id}` },
        user.sub,
      );
      await this.outbox.publish('search.reindex', { type: 'forum_post', action: 'upsert', id: post.id }, user.sub);
    } else if (status === 'pending') {
      await this.outbox.publish(
        'post.submitted',
        { postId: post.id, authorId: user.sub, eventId: `forum_post:${post.id}` },
        user.sub,
      );
    }

    return {
      id: post.id,
      status: post.status,
      board: post.board,
      title: post.title,
      publishedAt: iso(post.publishedAt),
      createdAt: post.createdAt.toISOString(),
    };
  }

  async updatePost(id: string, dto: UpdateForumPostDto, user: JwtPayload, meta: RequestMeta) {
    const post = await this.prisma.forumPost.findUnique({ where: { id } });
    if (!post || post.deletedAt) {
      throw new DomainError('FORUM_POST_NOT_FOUND', '帖子不存在或已被删除', undefined, 404);
    }
    if (post.authorId !== user.sub) {
      throw new DomainError('FORBIDDEN_ROLE', '只能编辑自己的帖子', undefined, 403);
    }
    if (post.status === 'archived') {
      throw new DomainError('FORUM_POST_NOT_EDITABLE', '已下架的帖子不能编辑', undefined, 409);
    }

    const title = dto.title !== undefined ? dto.title.trim() : post.title;
    const body = dto.body !== undefined ? dto.body.trim() : post.body;
    const tags = normalizeTags(dto.tags);
    const prescreen = process.env.FORUM_PRE_MODERATION !== 'false';

    let status = post.status;
    let rejectReason = post.rejectReason;
    if (dto.submit && (post.status === 'draft' || post.status === 'rejected')) {
      this.assertPostContent(title, body);
      if (user.role === 'admin') status = 'published';
      else if (prescreen || post.status === 'rejected') status = 'pending';
      else status = 'published';
      rejectReason = null;
    }

    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data: {
        title,
        body,
        ...(tags !== undefined ? { tags } : {}),
        status,
        rejectReason,
        editedAt: new Date(),
        ...(status === 'published' && !post.publishedAt ? { publishedAt: new Date() } : {}),
      },
    });

    if (status === 'pending') {
      await this.prisma.contentReview.upsert({
        where: { targetType_targetId: { targetType: 'forum_post', targetId: post.id } },
        create: {
          targetType: 'forum_post',
          targetId: post.id,
          status: 'pending',
          submittedBy: user.sub,
          reason: 'resubmit',
        },
        update: { status: 'pending', submittedBy: user.sub, reviewerId: null, reviewedAt: null, reason: 'resubmit' },
      });
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'forum.post.updated',
      targetType: 'forum_post',
      targetId: post.id,
      before: { title: post.title, status: post.status, tags: post.tags },
      after: { title: updated.title, status: updated.status, tags: updated.tags },
      ...meta,
    });

    if (status === 'published') {
      if (post.status !== 'published') {
        await this.outbox.publish(
          'post.published',
          { postId: post.id, authorId: post.authorId, eventId: `forum_post:${post.id}` },
          user.sub,
        );
      }
      await this.outbox.publish('search.reindex', { type: 'forum_post', action: 'upsert', id: post.id }, user.sub);
    } else {
      await this.outbox.publish('search.reindex', { type: 'forum_post', action: 'delete', id: post.id }, user.sub);
    }

    return {
      id: updated.id,
      status: updated.status,
      title: updated.title,
      editedAt: iso(updated.editedAt),
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  async deletePost(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    const post = await this.prisma.forumPost.findUnique({ where: { id } });
    if (!post || post.deletedAt) return; // 幂等
    const isAuthor = post.authorId === user.sub;
    const canDeleteAny = this.can(user, 'forum.post.delete.any');
    if (!isAuthor && !canDeleteAny) {
      throw new DomainError('FORBIDDEN_ROLE', '没有删除该帖子的权限', undefined, 403);
    }

    await this.prisma.$transaction([
      this.prisma.forumPost.update({
        where: { id: post.id },
        data: { deletedAt: new Date(), deletedBy: user.sub },
      }),
      this.prisma.contentReview.deleteMany({
        where: { targetType: 'forum_post', targetId: post.id, status: 'pending' },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'forum.post.deleted',
      targetType: 'forum_post',
      targetId: post.id,
      before: { authorId: post.authorId, status: post.status },
      ...meta,
    });
    await this.outbox.publish('search.reindex', { type: 'forum_post', action: 'delete', id: post.id }, user.sub);
  }

  async setLike(id: string, dto: SetLikeDto, user: JwtPayload, meta: RequestMeta) {
    const post = await this.prisma.forumPost.findUnique({ where: { id } });
    if (!post || post.deletedAt || post.status !== 'published') {
      throw new DomainError('FORUM_POST_NOT_FOUND', '帖子不存在或已被删除', undefined, 404);
    }

    const key = { targetType: 'forum_post', targetId: post.id, userId: user.sub, kind: 'like' };
    const existing = await this.prisma.reaction.findUnique({
      where: { targetType_targetId_userId_kind: key },
    });

    let likeCount = post.likeCount;
    if (dto.liked && !existing) {
      const [, updated] = await this.prisma.$transaction([
        this.prisma.reaction.create({ data: key }),
        this.prisma.forumPost.update({
          where: { id: post.id },
          data: { likeCount: { increment: 1 } },
          select: { likeCount: true },
        }),
      ]);
      likeCount = updated.likeCount;
    } else if (!dto.liked && existing) {
      await this.prisma.$transaction([
        this.prisma.reaction.delete({ where: { id: existing.id } }),
        this.prisma.forumPost.updateMany({
          where: { id: post.id, likeCount: { gt: 0 } },
          data: { likeCount: { decrement: 1 } },
        }),
      ]);
      const fresh = await this.prisma.forumPost.findUnique({
        where: { id: post.id },
        select: { likeCount: true },
      });
      likeCount = fresh?.likeCount ?? likeCount;
    }

    await this.audit.record({
      actorId: user.sub,
      action: dto.liked ? 'forum.post.liked' : 'forum.post.unliked',
      targetType: 'forum_post',
      targetId: post.id,
      after: { liked: dto.liked, likeCount },
      ...meta,
    });

    return { postId: post.id, liked: dto.liked, likeCount };
  }

  async pinPost(id: string, dto: PinPostDto, user: JwtPayload, meta: RequestMeta) {
    const post = await this.prisma.forumPost.findUnique({ where: { id } });
    if (!post || post.deletedAt) {
      throw new DomainError('FORUM_POST_NOT_FOUND', '帖子不存在或已被删除', undefined, 404);
    }
    if (post.status !== 'published') {
      throw new DomainError('FORUM_POST_INVALID_STATE', '仅已发布的帖子可置顶', { status: post.status }, 409);
    }
    if (dto.pinned && !post.pinned) {
      const pinnedCount = await this.prisma.forumPost.count({
        where: { board: post.board, pinned: true, status: 'published', deletedAt: null },
      });
      if (pinnedCount >= MAX_PINNED_PER_BOARD) {
        throw new DomainError('FORUM_PIN_LIMIT_EXCEEDED', `每个板块最多置顶 ${MAX_PINNED_PER_BOARD} 条`, undefined, 409);
      }
    }

    const updated = await this.prisma.forumPost.update({
      where: { id: post.id },
      data: { pinned: dto.pinned },
    });

    await this.audit.record({
      actorId: user.sub,
      action: 'forum.post.pinned',
      targetType: 'forum_post',
      targetId: post.id,
      before: { pinned: post.pinned },
      after: { pinned: updated.pinned },
      ...meta,
    });

    return {
      id: updated.id,
      pinned: updated.pinned,
      board: updated.board,
      updatedAt: updated.updatedAt.toISOString(),
    };
  }

  // ----------------------------------------------------------------- comments

  async listComments(postId: string, query: CommentListQueryDto, user: JwtPayload) {
    await this.requireVisiblePost(postId, user);
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;

    const rows = await this.prisma.comment.findMany({
      where: { postId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      skip,
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;

    const parentIds = new Set(page.filter((c) => c.parentId).map((c) => c.parentId as string));
    const aliveChildParents = new Set(
      (await this.prisma.comment.findMany({
        where: { postId, deletedAt: null, parentId: { in: page.map((c) => c.id) } },
        select: { parentId: true },
      }))
        .map((c) => c.parentId)
        .filter((p): p is string => Boolean(p)),
    );

    const visibleRows = page.filter(
      (c) => c.deletedAt === null || aliveChildParents.has(c.id) || parentIds.has(c.id),
    );

    const authors = await this.authorsFor(visibleRows.map((c) => c.authorId));
    const items = visibleRows.map((comment) => {
      const deleted = comment.deletedAt !== null;
      return {
        id: comment.id,
        postId: comment.postId,
        parentId: comment.parentId,
        author: authors.get(comment.authorId) ?? { id: comment.authorId, name: '同事', dept: '', avatarUrl: null },
        body: deleted ? '' : comment.body,
        replyToName: deleted ? null : this.replyToName(comment.body),
        deleted,
        createdAt: comment.createdAt.toISOString(),
      };
    });

    return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null);
  }

  async createComment(postId: string, dto: CreateCommentDto, user: JwtPayload, meta: RequestMeta) {
    const post = await this.requireVisiblePost(postId, user);
    if (post.status !== 'published') {
      throw new DomainError('FORUM_POST_INVALID_STATE', '当前帖子状态不允许评论', { status: post.status }, 409);
    }
    const body = dto.body.trim();
    if (!body) {
      throw new DomainError('FORUM_COMMENT_VALIDATION_FAILED', '评论不能为空', undefined, 422);
    }

    if (dto.parentId) {
      const parent = await this.prisma.comment.findUnique({ where: { id: dto.parentId } });
      if (!parent || parent.deletedAt || parent.postId !== post.id || parent.parentId) {
        throw new DomainError('FORUM_COMMENT_INVALID_PARENT', '父评论不属于本帖或超过一级回复', undefined, 422);
      }
    }

    const [comment] = await this.prisma.$transaction([
      this.prisma.comment.create({
        data: { postId: post.id, authorId: user.sub, body, parentId: dto.parentId ?? null },
      }),
      this.prisma.forumPost.update({
        where: { id: post.id },
        data: { commentCount: { increment: 1 } },
      }),
    ]);

    const mentions = this.parseMentions(body);
    await this.outbox.publish(
      'comment.created',
      {
        commentId: comment.id,
        postId: post.id,
        postAuthorId: post.authorId,
        authorId: user.sub,
        parentId: comment.parentId,
        mentionedNames: mentions,
        eventId: `forum_comment:${comment.id}`,
      },
      user.sub,
    );
    await this.outbox.publish(
      'notification.requested',
      {
        type: 'forum.comment',
        userId: post.authorId,
        link: `/forum/${post.id}#comment-${comment.id}`,
        mentionedNames: mentions,
      },
      user.sub,
    );

    await this.audit.record({
      actorId: user.sub,
      action: 'forum.comment.created',
      targetType: 'forum_comment',
      targetId: comment.id,
      after: { postId: post.id, parentId: comment.parentId },
      ...meta,
    });

    const authors = await this.authorsFor([comment.authorId]);
    return {
      id: comment.id,
      postId: comment.postId,
      parentId: comment.parentId,
      author: authors.get(comment.authorId) ?? { id: comment.authorId, name: '同事', dept: '', avatarUrl: null },
      body: comment.body,
      replyToName: this.replyToName(comment.body),
      createdAt: comment.createdAt.toISOString(),
      commentCount: post.commentCount + 1,
    };
  }

  async deleteComment(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    const comment = await this.prisma.comment.findUnique({ where: { id } });
    if (!comment || comment.deletedAt) return; // 幂等
    const canModerate = this.can(user, 'forum.post.moderate');
    if (comment.authorId !== user.sub && !canModerate) {
      throw new DomainError('FORBIDDEN_ROLE', '没有删除该评论的权限', undefined, 403);
    }

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.comment.update({
        where: { id: comment.id },
        data: { deletedAt: now, deletedBy: user.sub },
      }),
      this.prisma.forumPost.updateMany({
        where: { id: comment.postId, commentCount: { gt: 0 } },
        data: { commentCount: { decrement: 1 } },
      }),
    ]);

    await this.audit.record({
      actorId: user.sub,
      action: 'forum.comment.deleted',
      targetType: 'forum_comment',
      targetId: comment.id,
      before: { postId: comment.postId, authorId: comment.authorId },
      ...meta,
    });
    await this.outbox.publish(
      'search.reindex',
      { type: 'forum_post', action: 'upsert', id: comment.postId },
      user.sub,
    );
  }

  // ------------------------------------------------------------ review queue

  async listReviews(query: ReviewListQueryDto, user: JwtPayload) {
    const limit = parseLimit(query.limit);
    const cursor = decodeCursor<CursorState>(query.cursor);
    const skip = cursor?.skip ?? 0;
    const status = query.status ?? 'pending';
    const targetType = query.targetType ?? 'all';
    const mine = query.mine === true;
    const q = (query.q ?? '').trim().toLowerCase();

    const reviews = await this.prisma.contentReview.findMany({
      where: {
        status: { in: ['pending', 'approved', 'rejected'] },
        ...(targetType !== 'all' ? { targetType } : {}),
      },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: 500,
    });

    const targets = await this.resolveReviewTargets(reviews);
    const authors = await this.authorsFor([
      ...reviews.map((r) => r.submittedBy).filter((v): v is string => Boolean(v)),
      ...reviews.map((r) => r.reviewerId).filter((v): v is string => Boolean(v)),
    ]);

    const allRows = reviews
      .map((review) => {
        const target = targets.get(`${review.targetType}:${review.targetId}`);
        if (!target) return null;
        return { review, target };
      })
      .filter((row): row is NonNullable<typeof row> => row !== null)
      .filter(({ review, target }) => {
        if (targetType !== 'all' && review.targetType !== targetType) return false;
        if (query.board && query.board !== 'all' && target.board !== query.board) return false;
        if (q && !`${target.title} ${target.body}`.toLowerCase().includes(q)) return false;
        return true;
      });

    const mapped = allRows
      .filter(({ review }) => status === 'all' || review.status === status)
      .map(({ review, target }) => ({
        id: encodeReviewId(review.targetType, review.targetId),
        targetType: review.targetType,
        targetId: review.targetId,
        targetStatus: target.targetStatus,
        title: target.title,
        excerpt: excerptOf(target.body),
        authorId: target.authorId,
        board: target.board,
        submittedAt: review.createdAt,
        status: review.status,
        reason: review.reason,
        reviewerId: review.reviewerId,
        version: review.version,
      }));

    const statusCounts = { pending: 0, approved: 0, rejected: 0, drafts: 0 };
    for (const { review } of allRows) {
      if (review.status === 'pending') statusCounts.pending += 1;
      else if (review.status === 'approved') statusCounts.approved += 1;
      else if (review.status === 'rejected') statusCounts.rejected += 1;
    }

    if ((status === 'draft' || status === 'all') && mine) {
      const drafts = await this.prisma.forumPost.findMany({
        where: { authorId: user.sub, status: 'draft', deletedAt: null },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      });
      const draftAuthors = await this.authorsFor(drafts.map((d) => d.authorId));
      for (const [key, value] of draftAuthors) authors.set(key, value);
      statusCounts.drafts = drafts.length;
      for (const draft of drafts) {
        mapped.push({
          id: encodeReviewId('forum_post', draft.id),
          targetType: 'forum_post',
          targetId: draft.id,
          targetStatus: 'draft',
          title: draft.title || '未命名草稿',
          excerpt: excerptOf(draft.body),
          authorId: draft.authorId,
          board: draft.board,
          submittedAt: draft.createdAt,
          status: 'draft',
          reason: null,
          reviewerId: null,
          version: draft.version,
        });
      }
    }

    return this.paginateReviews(mapped, skip, limit, authors, statusCounts);
  }

  async passReview(id: string, dto: ReviewPassDto, user: JwtPayload, meta: RequestMeta) {
    const { targetType, targetId } = decodeReviewId(id);
    const review = await this.prisma.contentReview.findUnique({
      where: { targetType_targetId: { targetType, targetId } },
    });
    if (!review) {
      throw new DomainError('ADMIN_REVIEW_NOT_FOUND', '审核任务不存在', undefined, 404);
    }
    const target = await this.requireReviewTarget(targetType, targetId);
    if (target.authorId === user.sub) {
      throw new DomainError('ADMIN_REVIEW_SELF_FORBIDDEN', '不能审核自己的内容', undefined, 403);
    }

    const allowedFrom = review.status === 'pending' ? 'pending' : review.status === 'rejected' ? 'rejected' : null;
    if (!allowedFrom || (allowedFrom === 'rejected' && user.role !== 'admin')) {
      throw new DomainError('ADMIN_REVIEW_CONFLICT', '该审核任务已被处理或当前状态不允许通过', undefined, 409);
    }

    const now = new Date();
    const isKbarApply = targetType === 'kbar_apply';
    let kbarResult: { kbarId: string; appName: string; applicantId: string } | null = null;

    if (isKbarApply) {
      kbarResult = await this.prisma.$transaction(async (tx) => {
        const claimed = await tx.contentReview.updateMany({
          where: { id: review.id, status: allowedFrom },
          data: { status: 'approved', reviewerId: user.sub, reviewedAt: now, version: { increment: 1 } },
        });
        if (claimed.count === 0) {
          throw new DomainError('ADMIN_REVIEW_CONFLICT', '该内容已被其他审核员处理', undefined, 409);
        }
        const app = await tx.kbarApplication.findUnique({ where: { id: targetId } });
        if (!app || app.status !== allowedFrom) {
          throw new DomainError('ADMIN_REVIEW_CONFLICT', '该开吧申请已被处理', undefined, 409);
        }
        const duplicate = await tx.kbar.findFirst({ where: { name: app.name, deletedAt: null } });
        if (duplicate) {
          throw new DomainError('CONFLICT_DUPLICATE', '已存在同名社群，无法通过该申请', { name: app.name }, 409);
        }
        const duplicateApply = await tx.kbarApplication.findFirst({
          where: { name: app.name, status: 'pending', id: { not: app.id } },
        });
        if (duplicateApply) {
          throw new DomainError(
            'CONFLICT_DUPLICATE',
            '已有同名的开吧申请在审核，无法通过该申请',
            { name: app.name },
            409,
          );
        }
        const kbar = await tx.kbar.create({
          data: {
            name: app.name,
            icon: app.name.slice(0, 1),
            description: app.description,
            ownerId: app.applicantId,
            memberCount: 1,
          },
        });
        await tx.kbarMember.create({
          data: { kbarId: kbar.id, userId: app.applicantId, role: 'owner' },
        });
        await tx.kbarApplication.update({
          where: { id: app.id },
          data: { status: 'approved', kbarId: kbar.id, reviewerId: user.sub, reviewedAt: now },
        });
        return { kbarId: kbar.id, appName: app.name, applicantId: app.applicantId };
      });
    } else {
      const claimed = await this.prisma.contentReview.updateMany({
        where: { id: review.id, status: allowedFrom },
        data: { status: 'approved', reviewerId: user.sub, reviewedAt: now, version: { increment: 1 } },
      });
      if (claimed.count === 0) {
        throw new DomainError('ADMIN_REVIEW_CONFLICT', '该内容已被其他审核员处理', undefined, 409);
      }
      await this.applyReviewDecision(targetType, targetId, 'approved', null, user.sub, now);
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'admin.review.passed',
      targetType,
      targetId,
      before: { status: review.status },
      after: { status: 'approved', note: dto.note ?? null },
      ...meta,
    });
    if (kbarResult) {
      await this.audit.record({
        actorId: user.sub,
        action: 'kbar.created',
        targetType: 'kbar',
        targetId: kbarResult.kbarId,
        after: { ownerId: kbarResult.applicantId, applicationId: targetId, name: kbarResult.appName },
        ...meta,
      });
    }
    if (!isKbarApply) {
      await this.outbox.publish(
        'search.reindex',
        { type: targetType, action: 'upsert', id: targetId },
        user.sub,
      );
    }
    if (isKbarApply && kbarResult) {
      await this.outbox.publish(
        'notification.requested',
        {
          type: 'review.passed',
          userId: target.authorId,
          title: '开吧申请已通过',
          body: `你申请的开吧「${kbarResult.appName}」已通过，你已成为吧主。`,
          link: `/kbars/${kbarResult.kbarId}`,
        },
        user.sub,
      );
    } else if (!isKbarApply) {
      await this.outbox.publish(
        'notification.requested',
        {
          type: 'review.passed',
          userId: target.authorId,
          link: targetType === 'forum_post' ? `/forum/${targetId}` : `/${targetType}/${targetId}`,
        },
        user.sub,
      );
    }

    const fresh = await this.prisma.contentReview.findUnique({ where: { id: review.id } });
    return {
      reviewId: id,
      targetType,
      targetId,
      reviewStatus: 'approved',
      targetStatus: isKbarApply ? 'approved' : 'published',
      reviewerId: user.sub,
      decidedAt: now.toISOString(),
      version: fresh?.version ?? review.version + 1,
    };
  }

  async rejectReview(id: string, dto: ReviewRejectDto, user: JwtPayload, meta: RequestMeta) {
    const { targetType, targetId } = decodeReviewId(id);
    const review = await this.prisma.contentReview.findUnique({
      where: { targetType_targetId: { targetType, targetId } },
    });
    if (!review) {
      throw new DomainError('ADMIN_REVIEW_NOT_FOUND', '审核任务不存在', undefined, 404);
    }
    const target = await this.requireReviewTarget(targetType, targetId);
    if (target.authorId === user.sub) {
      throw new DomainError('ADMIN_REVIEW_SELF_FORBIDDEN', '不能审核自己的内容', undefined, 403);
    }
    const reason = dto.reason.trim();
    if (reason.length < 5) {
      throw new DomainError('ADMIN_REVIEW_REASON_REQUIRED', '驳回理由至少 5 个字', undefined, 422);
    }

    const now = new Date();
    const claimed = await this.prisma.contentReview.updateMany({
      where: { id: review.id, status: 'pending' },
      data: {
        status: 'rejected',
        reviewerId: user.sub,
        reason,
        reviewedAt: now,
        version: { increment: 1 },
      },
    });
    if (claimed.count === 0) {
      throw new DomainError('ADMIN_REVIEW_CONFLICT', '该内容已被其他审核员处理', undefined, 409);
    }

    await this.applyReviewDecision(targetType, targetId, 'rejected', reason, user.sub, now);

    await this.audit.record({
      actorId: user.sub,
      action: 'admin.review.rejected',
      targetType,
      targetId,
      before: { status: review.status },
      after: { status: 'rejected', reason },
      ...meta,
    });
    const isKbarApply = targetType === 'kbar_apply';
    if (!isKbarApply) {
      await this.outbox.publish('search.reindex', { type: targetType, action: 'delete', id: targetId }, user.sub);
    }
    if (isKbarApply) {
      await this.outbox.publish(
        'notification.requested',
        {
          type: 'review.rejected',
          userId: target.authorId,
          title: '开吧申请被驳回',
          body: `你申请的开吧「${target.name ?? ''}」未通过：${reason}`,
          link: '/kbars',
          reason,
        },
        user.sub,
      );
    } else {
      await this.outbox.publish(
        'notification.requested',
        {
          type: 'review.rejected',
          userId: target.authorId,
          link: targetType === 'forum_post' ? `/forum/${targetId}` : `/${targetType}/${targetId}`,
          reason,
        },
        user.sub,
      );
    }

    const fresh = await this.prisma.contentReview.findUnique({ where: { id: review.id } });
    return {
      reviewId: id,
      targetType,
      targetId,
      reviewStatus: 'rejected',
      targetStatus: 'rejected',
      reason,
      reviewerId: user.sub,
      decidedAt: now.toISOString(),
      version: fresh?.version ?? review.version + 1,
    };
  }

  // ------------------------------------------------------------------ helpers

  private async paginateReviews(
    rows: Array<{
      id: string;
      targetType: string;
      targetId: string;
      targetStatus: string;
      title: string;
      excerpt: string;
      authorId: string;
      board: string | null;
      submittedAt: Date;
      status: string;
      reason: string | null;
      reviewerId: string | null;
      version: number;
    }>,
    skip: number,
    limit: number,
    authors: Map<string, ForumAuthor>,
    statusCounts: { pending: number; approved: number; rejected: number; drafts: number },
  ) {
    const sorted = [...rows].sort(
      (a, b) => a.submittedAt.getTime() - b.submittedAt.getTime() || a.id.localeCompare(b.id),
    );
    const page = sorted.slice(skip, skip + limit);
    const hasMore = sorted.length > skip + limit;
    const now = Date.now();

    const items = page.map((row) => ({
      id: row.id,
      targetType: row.targetType,
      targetId: row.targetId,
      targetStatus: row.targetStatus,
      title: row.title,
      excerpt: row.excerpt,
      author: authors.get(row.authorId) ?? { id: row.authorId, name: '同事', dept: '', avatarUrl: null },
      board: row.board,
      submittedAt: row.submittedAt.toISOString(),
      slaDueAt: new Date(row.submittedAt.getTime() + SLA_MS).toISOString(),
      overdue: row.status === 'pending' && now > row.submittedAt.getTime() + SLA_MS,
      status: row.status,
      reason: row.reason,
      reviewer: row.reviewerId
        ? authors.get(row.reviewerId) ?? { id: row.reviewerId, name: '同事', dept: '', avatarUrl: null }
        : null,
      version: row.version,
    }));

    const firstPage = skip === 0;
    if (!firstPage) return pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null);

    return {
      ...pageResult(items, hasMore ? encodeCursor({ skip: skip + limit }) : null, sorted.length),
      statusCounts,
    };
  }

  private async resolveReviewTargets(
    reviews: Array<{ targetType: string; targetId: string }>,
  ): Promise<
    Map<
      string,
      { title: string; body: string; authorId: string; board: string | null; targetStatus: string }
    >
  > {
    const idsByType = new Map<string, string[]>();
    for (const review of reviews) {
      const list = idsByType.get(review.targetType) ?? [];
      list.push(review.targetId);
      idsByType.set(review.targetType, list);
    }

    const map = new Map<
      string,
      { title: string; body: string; authorId: string; board: string | null; targetStatus: string }
    >();

    const forumIds = idsByType.get('forum_post') ?? [];
    if (forumIds.length > 0) {
      const posts = await this.prisma.forumPost.findMany({
        where: { id: { in: forumIds }, deletedAt: null },
      });
      for (const post of posts) {
        map.set(`forum_post:${post.id}`, {
          title: post.title || '未命名草稿',
          body: post.body,
          authorId: post.authorId,
          board: post.board,
          targetStatus: post.status,
        });
      }
    }

    const questionIds = idsByType.get('qa_question') ?? [];
    if (questionIds.length > 0) {
      const questions = await this.prisma.question.findMany({
        where: { id: { in: questionIds }, deletedAt: null },
      });
      for (const question of questions) {
        map.set(`qa_question:${question.id}`, {
          title: question.title,
          body: question.body,
          authorId: question.authorId,
          board: null,
          targetStatus: question.status,
        });
      }
    }

    const kbarIds = idsByType.get('kbar_post') ?? [];
    if (kbarIds.length > 0) {
      const posts = await this.prisma.kbarPost.findMany({
        where: { id: { in: kbarIds }, deletedAt: null },
      });
      if (posts.length > 0) {
        const aliveKbars = await this.prisma.kbar.findMany({
          where: { id: { in: posts.map((p) => p.kbarId) }, deletedAt: null },
          select: { id: true },
        });
        const aliveKbarIds = new Set(aliveKbars.map((k) => k.id));
        for (const post of posts) {
          if (!aliveKbarIds.has(post.kbarId)) continue;
          map.set(`kbar_post:${post.id}`, {
            title: excerptOf(post.body, 30),
            body: post.body,
            authorId: post.authorId,
            board: null,
            targetStatus: post.status,
          });
        }
      }
    }

    const applyIds = idsByType.get('kbar_apply') ?? [];
    if (applyIds.length > 0) {
      const applications = await this.prisma.kbarApplication.findMany({
        where: { id: { in: applyIds } },
      });
      for (const app of applications) {
        map.set(`kbar_apply:${app.id}`, {
          title: app.name,
          body: `简介：${app.description} · 理由：${app.reason}`,
          authorId: app.applicantId,
          board: 'kbar',
          targetStatus: app.status,
        });
      }
    }

    return map;
  }

  private async requireReviewTarget(
    targetType: string,
    targetId: string,
  ): Promise<{ authorId: string; status: string; name?: string }> {
    if (targetType === 'forum_post') {
      const post = await this.prisma.forumPost.findUnique({ where: { id: targetId } });
      if (!post || post.deletedAt) {
        throw new DomainError('ADMIN_REVIEW_CONFLICT', '目标内容已删除或不存在', undefined, 409);
      }
      return { authorId: post.authorId, status: post.status };
    }
    if (targetType === 'qa_question') {
      const question = await this.prisma.question.findUnique({ where: { id: targetId } });
      if (!question || question.deletedAt) {
        throw new DomainError('ADMIN_REVIEW_CONFLICT', '目标内容已删除或不存在', undefined, 409);
      }
      return { authorId: question.authorId, status: question.status };
    }
    if (targetType === 'kbar_apply') {
      const app = await this.prisma.kbarApplication.findUnique({ where: { id: targetId } });
      if (!app || (app.status !== 'pending' && app.status !== 'rejected')) {
        throw new DomainError('ADMIN_REVIEW_CONFLICT', '该开吧申请已被处理或不存在', undefined, 409);
      }
      return { authorId: app.applicantId, status: app.status, name: app.name };
    }
    const post = await this.prisma.kbarPost.findUnique({ where: { id: targetId } });
    if (!post || post.deletedAt) {
      throw new DomainError('ADMIN_REVIEW_CONFLICT', '目标内容已删除或不存在', undefined, 409);
    }
    const kbar = await this.prisma.kbar.findUnique({ where: { id: post.kbarId, deletedAt: null } });
    if (!kbar) {
      throw new DomainError('ADMIN_REVIEW_CONFLICT', '目标内容已删除或不存在', undefined, 409);
    }
    return { authorId: post.authorId, status: post.status };
  }

  private async applyReviewDecision(
    targetType: string,
    targetId: string,
    decision: 'approved' | 'rejected',
    reason: string | null,
    reviewerId: string,
    now: Date,
  ): Promise<void> {
    if (targetType === 'forum_post') {
      const before = await this.prisma.forumPost.findUnique({
        where: { id: targetId },
        select: { status: true },
      });
      const updated = await this.prisma.forumPost.update({
        where: { id: targetId },
        data: {
          status: decision === 'approved' ? 'published' : 'rejected',
          rejectReason: decision === 'approved' ? null : reason,
          reviewerId,
          reviewedAt: now,
          ...(decision === 'approved' ? { publishedAt: now } : {}),
        },
        select: { authorId: true },
      });
      if (decision === 'approved' && before?.status !== 'published') {
        await this.outbox.publish(
          'post.published',
          { postId: targetId, authorId: updated.authorId, eventId: `forum_post:${targetId}` },
          reviewerId,
        );
      }
      return;
    }
    if (targetType === 'qa_question') {
      await this.prisma.question.update({
        where: { id: targetId },
        data: {
          status: decision === 'approved' ? 'published' : 'rejected',
          rejectReason: decision === 'approved' ? null : reason,
          reviewedAt: now,
        },
      });
      return;
    }
    if (targetType === 'kbar_apply') {
      if (decision === 'approved') {
        await this.prisma.kbarApplication.update({
          where: { id: targetId },
          data: { status: 'approved', reviewerId, reviewedAt: now },
        });
        return;
      }
      await this.prisma.kbarApplication.update({
        where: { id: targetId },
        data: { status: 'rejected', reviewReason: reason, reviewerId, reviewedAt: now },
      });
      return;
    }
    await this.prisma.kbarPost.update({
      where: { id: targetId },
      data: { status: decision === 'approved' ? 'published' : 'rejected' },
    });
  }

  private async requireVisiblePost(id: string, user: JwtPayload) {
    const post = await this.prisma.forumPost.findUnique({ where: { id } });
    if (!post || post.deletedAt) {
      throw new DomainError('FORUM_POST_NOT_FOUND', '帖子不存在或已被删除', undefined, 404);
    }
    const canModerate = this.can(user, 'forum.post.moderate');
    const isAuthor = post.authorId === user.sub;
    const visible =
      post.status === 'published' ||
      (post.status === 'draft' && isAuthor) ||
      ((post.status === 'pending' || post.status === 'rejected') && (isAuthor || canModerate)) ||
      (post.status === 'archived' && user.role === 'admin');
    if (!visible) {
      throw new DomainError('FORUM_POST_NOT_FOUND', '帖子不存在或已被删除', undefined, 404);
    }
    return post;
  }

  private assertPostContent(title?: string, body?: string): void {
    const t = (title ?? '').trim();
    const b = (body ?? '').trim();
    if (t.length < 2 || t.length > 60) {
      throw new DomainError('FORUM_POST_VALIDATION_FAILED', '标题需为 2—60 字', undefined, 422);
    }
    if (b.length < 1 || b.length > 1000) {
      throw new DomainError('FORUM_POST_VALIDATION_FAILED', '正文需为 1—1000 字', undefined, 422);
    }
  }

  private async likedSet(userId: string, postIds: string[]): Promise<Set<string>> {
    if (postIds.length === 0) return new Set();
    const rows = await this.prisma.reaction.findMany({
      where: { targetType: 'forum_post', targetId: { in: postIds }, userId, kind: 'like' },
      select: { targetId: true },
    });
    return new Set(rows.map((r) => r.targetId));
  }

  private replyToName(body: string): string | null {
    const match = body.match(/@([一-龥A-Za-z0-9_-]{1,20})/);
    return match ? match[1] : null;
  }

  private parseMentions(body: string): string[] {
    return [...new Set([...body.matchAll(MENTION_RE)].map((m) => m[1]))];
  }

  private toPostSummary(
    post: {
      id: string;
      board: string;
      title: string;
      body: string;
      status: string;
      pinned: boolean;
      tags: string[];
      authorId: string;
      likeCount: number;
      commentCount: number;
      createdAt: Date;
      publishedAt: Date | null;
      rejectReason: string | null;
    },
    authors: Map<string, ForumAuthor>,
    liked: Set<string>,
    user: JwtPayload,
  ) {
    const isAuthor = post.authorId === user.sub;
    const canModerate = this.can(user, 'forum.post.moderate');
    const showRejectReason = isAuthor || canModerate;
    return {
      id: post.id,
      board: post.board,
      status: post.status,
      pinned: post.pinned,
      title: post.title || '未命名草稿',
      excerpt: excerptOf(post.body),
      author: authors.get(post.authorId) ?? { id: post.authorId, name: '同事', dept: '', avatarUrl: null },
      tags: post.tags,
      likeCount: post.likeCount,
      commentCount: post.commentCount,
      likedByMe: liked.has(post.id),
      createdAt: post.createdAt.toISOString(),
      publishedAt: iso(post.publishedAt),
      rejectReason: showRejectReason ? post.rejectReason : null,
    };
  }

  private async authorsFor(ids: string[]): Promise<Map<string, ForumAuthor>> {
    const map = new Map<string, ForumAuthor>();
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
}
