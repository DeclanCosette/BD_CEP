import { api, openSse, type ApiError } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type AiMessageRole = 'user' | 'assistant';
export type AiMessageStatus = 'streaming' | 'completed' | 'failed' | 'refused';
export type AiFinishReason =
  | 'stop'
  | 'length'
  | 'refused'
  | 'timeout'
  | 'upstream_error'
  | 'cancelled';
export type AiFeedbackValue = 'helpful' | 'unhelpful';
export type AiFeedbackReason =
  | 'inaccurate'
  | 'missing_citation'
  | 'outdated'
  | 'irrelevant'
  | 'too_long'
  | 'other';

export const FEEDBACK_REASONS: Array<{ key: AiFeedbackReason; label: string }> = [
  { key: 'inaccurate', label: '内容不准确' },
  { key: 'missing_citation', label: '缺少出处' },
  { key: 'outdated', label: '信息过时' },
  { key: 'irrelevant', label: '答非所问' },
  { key: 'too_long', label: '太长' },
  { key: 'other', label: '其他' },
];

export interface AiCitation {
  citationId: string;
  sourceType: string;
  sourceId: string;
  title: string;
  url: string | null;
  section: string | null;
  score: number | null;
  rank: number;
  status: 'verified' | 'unverified';
}

export interface AiFeedback {
  value: AiFeedbackValue;
  reason: AiFeedbackReason | null;
  reasonText: string | null;
  updatedAt: string;
}

export interface AiMessage {
  id: string;
  conversationId: string;
  role: AiMessageRole;
  content: string;
  status: AiMessageStatus;
  finishReason: AiFinishReason | null;
  partial: boolean;
  errorCode: string | null;
  citations: AiCitation[];
  feedback: AiFeedback | null;
  tokens: number | null;
  latencyMs: number | null;
  model: string | null;
  createdAt: string;
}

export interface AiConversationSummary {
  id: string;
  title: string;
  messageCount: number;
  lastMessageAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AiConversationDetail extends AiConversationSummary {
  enabled?: boolean;
  owner?: { id: string; name: string | null };
  messages: AiMessage[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface AiHealth {
  enabled: boolean;
  status: 'ok' | 'degraded' | 'down' | 'disabled';
  components: Record<string, string>;
  degradedReasons: string[];
  /** 后台 `ai.config.starters` 的推荐问题；未配置/关闭时为 []。 */
  starters: string[];
  message?: string;
  checkedAt: string;
}

export interface AiConversationPage extends Paginated<AiConversationSummary> {
  enabled: boolean;
}

export interface FeedbackResult {
  enabled: boolean;
  messageId: string;
  value: AiFeedbackValue;
  reason: AiFeedbackReason | null;
  reasonText: string | null;
  updatedAt: string;
}

/** 本人会话列表；AI 关闭时返回空列表并带 enabled:false。 */
export function listConversations(params: {
  cursor?: string;
  limit?: number;
} = {}): Promise<AiConversationPage> {
  return api<AiConversationPage>('/ai/conversations', {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

/** 新建会话；标题留空时服务端在首条消息后自动生成。 */
export function createConversation(title?: string): Promise<AiConversationSummary> {
  return api<AiConversationSummary>('/ai/conversations', {
    method: 'POST',
    body: title ? { title } : {},
  });
}

/** 会话详情与消息（向前翻页）。 */
export function getConversation(
  id: string,
  params: { cursor?: string; limit?: number } = {},
): Promise<AiConversationDetail> {
  return api<AiConversationDetail>(`/ai/conversations/${id}`, {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

/** 删除本人会话（软删除，204）。 */
export function deleteConversation(id: string): Promise<void> {
  return api<void>(`/ai/conversations/${id}`, { method: 'DELETE' });
}

/** 导出本人会话 Markdown 的下载地址（带 Authorization 由页面用 blob 方式拉取）。 */
export function exportConversation(id: string): Promise<string> {
  return api<string>(`/ai/conversations/${id}/export`, { query: { format: 'md' } });
}

/** 健康状态；AI 未开启时 status 为 disabled。 */
export function getAiHealth(): Promise<AiHealth> {
  return api<AiHealth>('/ai/health');
}

export function submitFeedback(
  messageId: string,
  helpful: boolean,
  reason?: AiFeedbackReason | null,
): Promise<FeedbackResult> {
  return api<FeedbackResult>(`/ai/messages/${messageId}/feedback`, {
    method: 'POST',
    body: { helpful, reason: reason ?? null },
  });
}

export interface ChatStreamHandlers {
  onMeta?: (data: {
    enabled: boolean;
    requestId: string;
    messageId: string;
    conversationId: string;
    mode: 'answer' | 'refusal' | 'cached';
    model: string | null;
    degraded: boolean;
  }) => void;
  onDelta?: (data: { messageId: string; seq: number; text: string }) => void;
  onCitation?: (data: AiCitation & { messageId: string; seq: number }) => void;
  onDone?: (data: {
    enabled: boolean;
    requestId: string;
    messageId: string;
    finishReason: AiFinishReason;
    partial: boolean;
    usage: { promptTokens: number; completionTokens: number; totalTokens: number };
    latencyMs: number;
    citationCount: number;
    degraded: boolean;
  }) => void;
  onError?: (error: ApiError) => void;
  onStreamError?: (data: {
    requestId: string;
    messageId: string | null;
    code: string;
    message: string;
    retryable: boolean;
  }) => void;
}

/** 发送消息并消费 SSE 流；中止只结束前端读取，服务端按自身策略落库。 */
export async function sendMessageStream(
  conversationId: string,
  content: string,
  handlers: ChatStreamHandlers,
  signal?: AbortSignal,
): Promise<void> {
  await openSse(
    `/ai/conversations/${conversationId}/messages`,
    { content },
    {
      signal,
      onError: handlers.onError,
      onEvent: (event, data) => {
        const payload = data as Record<string, unknown>;
        switch (event) {
          case 'meta':
            handlers.onMeta?.(payload as never);
            break;
          case 'delta':
            handlers.onDelta?.(payload as never);
            break;
          case 'citation':
            handlers.onCitation?.(payload as never);
            break;
          case 'done':
            handlers.onDone?.(payload as never);
            break;
          case 'error':
            handlers.onStreamError?.(payload as never);
            break;
          default:
            break;
        }
      },
    },
  );
}
