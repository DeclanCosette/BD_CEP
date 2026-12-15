import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { DomainError } from '../../common/errors';
import { decodeCursor, encodeCursor, pageResult, parseLimit } from '../../common/pagination';
import type { JwtPayload } from '../../common/request-types';
import { AuditService } from '../../infra/audit.service';
import { DirectoryService } from '../../infra/directory.service';
import { PrismaService } from '../../infra/prisma.service';
import type {
  ConversationDetailQueryDto,
  ConversationListQueryDto,
  CreateConversationDto,
  ExportQueryDto,
  FeedbackDto,
  SendMessageDto,
} from './dto';

interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

interface ConversationCursorState {
  createdAt: string;
  id: string;
  [key: string]: unknown;
}

interface MessageCursorState {
  createdAt: string;
  id: string;
  direction?: string;
  [key: string]: unknown;
}

export interface ChatCitation {
  citationId: string;
  sourceType: string;
  sourceId: string;
  title: string;
  url: string | null;
  section: string | null;
  score: number | null;
  rank: number;
  status: 'verified';
}

export interface ChatResult {
  enabled: boolean;
  requestId: string;
  conversationId: string;
  messageId: string;
  mode: 'answer' | 'refusal' | 'cached';
  model: string | null;
  degraded: boolean;
  text: string;
  finishReason: string;
  partial: boolean;
  citations: ChatCitation[];
  usage: { promptTokens: number; completionTokens: number; totalTokens: number };
  latencyMs: number;
  errorCode?: string;
  errorMessage?: string;
  retryable?: boolean;
}

const AI_SETTING_KEY = 'ai.enabled';
const AI_CONFIG_KEY = 'ai.config';
const DEFAULT_TITLE = '新会话';
const DISABLED_CONVERSATION_ID = 'ai-disabled';
const MAX_QUESTION_CHARS = 1000;
const MAX_EXPORT_MESSAGES = 500;
const MAX_STARTERS = 6;
const MAX_STARTER_CHARS = 100;
const CONTROL_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/;

const DISABLED_REPLY =
  'AI 咨询助手当前未启用。你可以先在「问答」或「搜索」中查找相关内容，或联系管理员启用。';
const NOT_WIRED_REPLY =
  'AI 服务暂时不可用，请稍后重试；也可以先在「问答」或「搜索」中查找相关内容。';

function iso(value: Date | null | undefined): string | null {
  return value ? value.toISOString() : null;
}

function excerpt(text: string, max = 30): string {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim());
  return chars.length > max ? `${chars.slice(0, max).join('')}…` : chars.join('');
}

function envEnabled(): boolean | null {
  const raw = (process.env.AI_ENABLED ?? '').trim().toLowerCase();
  if (['1', 'true', 'yes', 'on'].includes(raw)) return true;
  if (['0', 'false', 'no', 'off'].includes(raw)) return false;
  return null;
}

@Injectable()
export class AiService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
  ) {}

  // ---------------------------------------------------------------- config gate

  /** M1 默认关闭：AdminSetting `ai.enabled` 或环境变量 `AI_ENABLED`，缺省 false。 */
  async isEnabled(): Promise<boolean> {
    const fromEnv = envEnabled();
    if (fromEnv !== null) return fromEnv;
    try {
      const row = await this.prisma.adminSetting.findUnique({ where: { key: AI_SETTING_KEY } });
      return row?.value === true || row?.value === 'true';
    } catch {
      return false;
    }
  }

  /**
   * 推荐问题：AdminSetting `ai.config` 的 `{ starters: string[] }`。
   * 仅保留字符串，trim 后 1—100 字、去重，最多 6 条；未配置/异常返回 []。
   */
  private async readStarters(): Promise<string[]> {
    try {
      const row = await this.prisma.adminSetting.findUnique({ where: { key: AI_CONFIG_KEY } });
      let value = row?.value as unknown;
      if (typeof value === 'string') {
        try {
          value = JSON.parse(value);
        } catch {
          return [];
        }
      }
      if (!value || typeof value !== 'object' || Array.isArray(value)) return [];
      const raw = (value as Record<string, unknown>).starters;
      if (!Array.isArray(raw)) return [];

      const seen = new Set<string>();
      const starters: string[] = [];
      for (const item of raw) {
        if (typeof item !== 'string') continue;
        const text = item.trim();
        if (!text || CONTROL_CHARS.test(text)) continue;
        if (Array.from(text).length > MAX_STARTER_CHARS) continue;
        if (seen.has(text)) continue;
        seen.add(text);
        starters.push(text);
        if (starters.length >= MAX_STARTERS) break;
      }
      return starters;
    } catch {
      return [];
    }
  }

  // ---------------------------------------------------------------- conversations

  async listConversations(query: ConversationListQueryDto, user: JwtPayload) {
    if (!(await this.isEnabled())) {
      return { enabled: false, items: [], nextCursor: null, total: 0 };
    }

    const limit = parseLimit(query.limit, 20, 100);
    const cursor = this.parseConversationCursor(query.cursor);
    const baseWhere: Prisma.AiConversationWhereInput = { userId: user.sub, deletedAt: null };
    const where: Prisma.AiConversationWhereInput = cursor
      ? {
          ...baseWhere,
          OR: [
            { createdAt: { lt: new Date(cursor.createdAt) } },
            { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
          ],
        }
      : baseWhere;

    const [rows, total] = await Promise.all([
      this.prisma.aiConversation.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: limit + 1,
      }),
      cursor ? Promise.resolve<number | undefined>(undefined) : this.prisma.aiConversation.count({ where: baseWhere }),
    ]);

    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const last = page[page.length - 1];
    const nextCursor =
      hasMore && last
        ? encodeCursor({ createdAt: last.createdAt.toISOString(), id: last.id, direction: 'older' })
        : null;

    const result = pageResult(page.map((row) => this.toConversation(row)), nextCursor, total);
    return { enabled: true, ...result };
  }

  async createConversation(dto: CreateConversationDto, user: JwtPayload, _meta: RequestMeta) {
    if (!(await this.isEnabled())) {
      const now = new Date().toISOString();
      return {
        enabled: false,
        id: DISABLED_CONVERSATION_ID,
        title: dto.title?.trim() || DEFAULT_TITLE,
        messageCount: 0,
        lastMessageAt: null,
        createdAt: now,
        updatedAt: now,
      };
    }

    const title = dto.title?.trim() || DEFAULT_TITLE;
    if (CONTROL_CHARS.test(title)) {
      throw new DomainError('VALIDATION_FAILED', '标题包含非法字符', undefined, 422);
    }

    const row = await this.prisma.aiConversation.create({
      data: { userId: user.sub, title },
    });
    return { enabled: true, ...this.toConversation(row) };
  }

  async getConversation(id: string, query: ConversationDetailQueryDto, user: JwtPayload) {
    if (!(await this.isEnabled())) {
      return {
        enabled: false,
        id,
        title: DEFAULT_TITLE,
        messageCount: 0,
        lastMessageAt: null,
        createdAt: null,
        messages: [],
        nextCursor: null,
        hasMore: false,
      };
    }

    const conversation = await this.requireConversation(id, user);
    const limit = parseLimit(query.limit, 50, 100);
    const cursor = this.parseMessageCursor(query.cursor);

    const where: Prisma.AiMessageWhereInput = cursor
      ? {
          conversationId: id,
          OR: [
            { createdAt: { lt: new Date(cursor.createdAt) } },
            { createdAt: new Date(cursor.createdAt), id: { lt: cursor.id } },
          ],
        }
      : { conversationId: id };

    const rows = await this.prisma.aiMessage.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit + 1,
    });
    const hasMore = rows.length > limit;
    const page = hasMore ? rows.slice(0, limit) : rows;
    const oldest = page[page.length - 1];
    const nextCursor =
      hasMore && oldest
        ? encodeCursor({ createdAt: oldest.createdAt.toISOString(), id: oldest.id, direction: 'older' })
        : null;

    const ordered = [...page].reverse();
    const ids = ordered.map((m) => m.id);
    const [citations, feedback] = await Promise.all([
      this.citationsByMessage(ids),
      this.feedbackByMessage(ids, user.sub),
    ]);
    const owner = await this.directory.userSummary(user.sub);

    return {
      enabled: true,
      ...this.toConversation(conversation),
      owner: owner ? { id: owner.id, name: owner.name } : { id: user.sub, name: null },
      messages: ordered.map((m) => this.toMessage(m, citations.get(m.id) ?? [], feedback.get(m.id) ?? null)),
      nextCursor,
      hasMore,
    };
  }

  async deleteConversation(id: string, user: JwtPayload, meta: RequestMeta): Promise<void> {
    if (!(await this.isEnabled())) return;

    const conversation = await this.requireConversation(id, user);
    await this.prisma.aiConversation.update({
      where: { id: conversation.id },
      data: { deletedAt: new Date() },
    });
    await this.audit.record({
      actorId: user.sub,
      action: 'ai.conversation.deleted',
      targetType: 'ai_conversation',
      targetId: conversation.id,
      ip: meta.ip ?? null,
      ua: meta.ua ?? null,
      requestId: meta.requestId ?? null,
    });
  }

  async exportConversation(id: string, _query: ExportQueryDto, user: JwtPayload, meta: RequestMeta) {
    if (!(await this.isEnabled())) {
      return {
        filename: `ai-conversation-${this.dateStamp()}.md`,
        markdown: `# ${DEFAULT_TITLE}\n\n> ${DISABLED_REPLY}\n`,
      };
    }

    const conversation = await this.requireConversation(id, user);
    const total = await this.prisma.aiMessage.count({ where: { conversationId: id } });
    if (total > MAX_EXPORT_MESSAGES) {
      throw new DomainError('AI_EXPORT_TOO_LARGE', '导出消息超过 500 条，请缩小范围', undefined, 422);
    }

    const messages = await this.prisma.aiMessage.findMany({
      where: { conversationId: id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      take: MAX_EXPORT_MESSAGES,
    });
    const citations = await this.citationsByMessage(messages.map((m) => m.id));

    const lines: string[] = [
      `# ${conversation.title}`,
      '',
      `> 导出时间：${new Date().toISOString()}`,
      `> 共 ${messages.length} 条消息。回答由 AI 生成，仅供内部参考，以文档原文为准。`,
      '',
    ];
    for (const message of messages) {
      lines.push(message.role === 'user' ? '## 用户' : '## 助手', message.content, '');
      for (const citation of citations.get(message.id) ?? []) {
        lines.push(`来源：[${citation.title}](${citation.url ?? '#'})`, '');
      }
    }

    await this.audit.record({
      actorId: user.sub,
      action: 'ai.conversation.exported',
      targetType: 'ai_conversation',
      targetId: conversation.id,
      after: { messageCount: messages.length, format: 'md' },
      ip: meta.ip ?? null,
      ua: meta.ua ?? null,
      requestId: meta.requestId ?? null,
    });

    return {
      filename: `ai-conversation-${this.dateStamp()}.md`,
      markdown: `${lines.join('\n').trimEnd()}\n`,
    };
  }

  // ---------------------------------------------------------------- chat (SSE source)

  async chat(
    conversationId: string,
    dto: SendMessageDto,
    user: JwtPayload,
    meta: RequestMeta,
  ): Promise<ChatResult> {
    const requestId = meta.requestId ?? '';
    if (!(await this.isEnabled())) {
      return {
        enabled: false,
        requestId,
        conversationId,
        messageId: randomUUID(),
        mode: 'refusal',
        model: null,
        degraded: false,
        text: DISABLED_REPLY,
        finishReason: 'refused',
        partial: false,
        citations: [],
        usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
        latencyMs: 0,
      };
    }

    const startedAt = Date.now();
    const conversation = await this.requireConversation(conversationId, user);
    const question = this.normalizeQuestion(dto.content);
    const now = new Date();
    const userMessageId = randomUUID();
    const assistantMessageId = randomUUID();
    const autoTitle =
      conversation.title === DEFAULT_TITLE && conversation.messageCount === 0
        ? excerpt(question)
        : undefined;

    await this.prisma.$transaction([
      this.prisma.aiMessage.create({
        data: { id: userMessageId, conversationId, role: 'user', content: question, status: 'completed' },
      }),
      this.prisma.aiMessage.create({
        data: {
          id: assistantMessageId,
          conversationId,
          role: 'assistant',
          content: NOT_WIRED_REPLY,
          status: 'completed',
          finishReason: 'refused',
          partial: false,
        },
      }),
      this.prisma.aiConversation.update({
        where: { id: conversationId },
        data: {
          messageCount: { increment: 2 },
          lastMessageAt: now,
          ...(autoTitle ? { title: autoTitle } : {}),
        },
      }),
    ]);

    return {
      enabled: true,
      requestId,
      conversationId,
      messageId: assistantMessageId,
      mode: 'refusal',
      model: null,
      degraded: false,
      text: NOT_WIRED_REPLY,
      finishReason: 'refused',
      partial: false,
      citations: [],
      usage: { promptTokens: 0, completionTokens: 0, totalTokens: 0 },
      latencyMs: Date.now() - startedAt,
    };
  }

  // ---------------------------------------------------------------- feedback

  async feedback(messageId: string, dto: FeedbackDto, user: JwtPayload, _meta: RequestMeta) {
    const value = dto.helpful ? 'helpful' : 'unhelpful';
    const now = new Date().toISOString();
    if (!(await this.isEnabled())) {
      return {
        enabled: false,
        messageId,
        value,
        reason: dto.reason ?? null,
        reasonText: dto.reasonText ?? null,
        updatedAt: now,
      };
    }

    const message = await this.prisma.aiMessage.findUnique({ where: { id: messageId } });
    if (!message) {
      throw new DomainError('AI_MESSAGE_NOT_FOUND', '消息不存在', undefined, 404);
    }
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id: message.conversationId, userId: user.sub, deletedAt: null },
      select: { id: true },
    });
    if (!conversation) {
      throw new DomainError('AI_MESSAGE_NOT_FOUND', '消息不存在', undefined, 404);
    }
    if (message.role !== 'assistant') {
      throw new DomainError('AI_FEEDBACK_TARGET_INVALID', '仅助手回答可反馈', undefined, 422);
    }
    if (message.status === 'streaming') {
      throw new DomainError('AI_MESSAGE_NOT_READY', '回答尚未完成，请稍后重试', undefined, 409);
    }

    const reason = dto.reason ?? null;
    await this.prisma.$transaction([
      this.prisma.aiFeedback.upsert({
        where: { messageId_userId: { messageId, userId: user.sub } },
        create: { messageId, userId: user.sub, helpful: dto.helpful, reason },
        update: { helpful: dto.helpful, reason },
      }),
      this.prisma.aiMessage.update({ where: { id: messageId }, data: { feedback: value } }),
    ]);

    return {
      enabled: true,
      messageId,
      value,
      reason,
      reasonText: dto.reasonText ?? null,
      updatedAt: now,
    };
  }

  // ---------------------------------------------------------------- health

  async health() {
    const enabled = await this.isEnabled();
    const checkedAt = new Date().toISOString();
    if (!enabled) {
      return {
        enabled: false,
        status: 'disabled' as const,
        components: { rag: 'disabled', vector: 'disabled', bm25: 'disabled', llm: 'disabled' },
        degradedReasons: [] as string[],
        starters: [] as string[],
        message: DISABLED_REPLY,
        checkedAt,
      };
    }
    return {
      enabled: true,
      status: 'degraded' as const,
      components: { rag: 'unknown', vector: 'unknown', bm25: 'unknown', llm: 'unknown' },
      degradedReasons: ['HEALTH_PROBE_NOT_CONFIGURED'],
      starters: await this.readStarters(),
      checkedAt,
    };
  }

  // ---------------------------------------------------------------- helpers

  private async requireConversation(id: string, user: JwtPayload) {
    const conversation = await this.prisma.aiConversation.findFirst({
      where: { id, userId: user.sub, deletedAt: null },
    });
    if (!conversation) {
      throw new DomainError('AI_CONVERSATION_NOT_FOUND', '会话不存在或已删除', undefined, 404);
    }
    return conversation;
  }

  private normalizeQuestion(raw: string): string {
    const text = (raw ?? '').trim();
    if (!text) {
      throw new DomainError('VALIDATION_FAILED', '问题不能为空', undefined, 422);
    }
    if (CONTROL_CHARS.test(text)) {
      throw new DomainError('VALIDATION_FAILED', '问题包含非法字符', undefined, 422);
    }
    if (Array.from(text).length > MAX_QUESTION_CHARS) {
      throw new DomainError('AI_QUESTION_TOO_LONG', '问题不能超过 1000 字', undefined, 422);
    }
    return text;
  }

  private parseConversationCursor(raw?: string): ConversationCursorState | null {
    const state = decodeCursor<ConversationCursorState>(raw);
    if (!state) return null;
    if (
      typeof state.createdAt !== 'string' ||
      typeof state.id !== 'string' ||
      Number.isNaN(Date.parse(state.createdAt))
    ) {
      throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
    }
    return state;
  }

  private parseMessageCursor(raw?: string): MessageCursorState | null {
    const state = decodeCursor<MessageCursorState>(raw);
    if (!state) return null;
    if (
      typeof state.createdAt !== 'string' ||
      typeof state.id !== 'string' ||
      Number.isNaN(Date.parse(state.createdAt))
    ) {
      throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
    }
    return state;
  }

  private toConversation(row: {
    id: string;
    title: string;
    messageCount: number;
    lastMessageAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: row.id,
      title: row.title,
      messageCount: row.messageCount,
      lastMessageAt: iso(row.lastMessageAt),
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  }

  private toMessage(
    message: {
      id: string;
      conversationId: string;
      role: string;
      content: string;
      status: string;
      citations: unknown;
      tokens: number | null;
      latencyMs: number | null;
      feedback: string | null;
      model: string | null;
      errorCode: string | null;
      finishReason: string | null;
      partial: boolean;
      createdAt: Date;
    },
    citations: ChatCitation[],
    feedback: { value: string; reason: string | null; reasonText: string | null; updatedAt: string } | null,
  ) {
    return {
      id: message.id,
      conversationId: message.conversationId,
      role: message.role,
      content: message.content,
      status: message.status,
      finishReason: message.finishReason,
      partial: message.partial,
      errorCode: message.errorCode,
      citations,
      feedback,
      /** 契约示例为 { prompt, completion, total }；schema 仅有 tokens Int，暂回传总数。 */
      tokens: message.tokens,
      latencyMs: message.latencyMs,
      model: message.model,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private async citationsByMessage(messageIds: string[]): Promise<Map<string, ChatCitation[]>> {
    const grouped = new Map<string, ChatCitation[]>();
    if (messageIds.length === 0) return grouped;
    const rows = await this.prisma.aiCitation.findMany({
      where: { messageId: { in: messageIds } },
      orderBy: [{ messageId: 'asc' }, { score: 'desc' }],
    });
    for (const row of rows) {
      const list = grouped.get(row.messageId) ?? [];
      list.push({
        citationId: row.id,
        sourceType: row.sourceType,
        sourceId: row.sourceId,
        title: row.title,
        url: row.url,
        section: row.section,
        score: row.score,
        rank: list.length + 1,
        status: 'verified',
      });
      grouped.set(row.messageId, list);
    }
    return grouped;
  }

  private async feedbackByMessage(messageIds: string[], userId: string) {
    const grouped = new Map<
      string,
      { value: string; reason: string | null; reasonText: string | null; updatedAt: string }
    >();
    if (messageIds.length === 0) return grouped;
    const rows = await this.prisma.aiFeedback.findMany({
      where: { messageId: { in: messageIds }, userId },
    });
    for (const row of rows) {
      grouped.set(row.messageId, {
        value: row.helpful ? 'helpful' : 'unhelpful',
        reason: row.reason,
        reasonText: null,
        updatedAt: row.createdAt.toISOString(),
      });
    }
    return grouped;
  }

  private dateStamp(): string {
    return new Date().toISOString().slice(0, 10).replace(/-/g, '');
  }
}
