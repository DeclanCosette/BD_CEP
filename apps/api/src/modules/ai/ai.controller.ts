import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Res,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { AiService, type ChatResult } from './ai.service';
import {
  ConversationDetailQueryDto,
  ConversationListQueryDto,
  CreateConversationDto,
  ExportQueryDto,
  FeedbackDto,
  SendMessageDto,
} from './dto';

interface SseEvent {
  event: string;
  data: Record<string, unknown>;
  id?: string;
}

@Controller('ai')
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get('health')
  @Permissions('ai.ask')
  health() {
    return this.ai.health();
  }

  @Get('conversations')
  @Permissions('ai.ask', 'ai.history.read')
  list(@Query() query: ConversationListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.ai.listConversations(query, user);
  }

  @Post('conversations')
  @Permissions('ai.ask')
  create(
    @Body() dto: CreateConversationDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.ai.createConversation(dto ?? {}, user, meta);
  }

  @Get('conversations/:id')
  @Permissions('ai.ask', 'ai.history.read')
  detail(
    @Param('id') id: string,
    @Query() query: ConversationDetailQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.ai.getConversation(id, query, user);
  }

  @Get('conversations/:id/export')
  @Permissions('ai.history.read')
  async export(
    @Param('id') id: string,
    @Query() query: ExportQueryDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.ai.exportConversation(id, query, user, meta);
    void reply.header('Content-Type', 'text/markdown; charset=utf-8');
    void reply.header('Content-Disposition', `attachment; filename="${result.filename}"`);
    return result.markdown;
  }

  @Delete('conversations/:id')
  @HttpCode(204)
  @Permissions('ai.ask', 'ai.history.read')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.ai.deleteConversation(id, user, meta);
  }

  @Post('conversations/:id/messages')
  @Permissions('ai.ask')
  async sendMessage(
    @Param('id') id: string,
    @Body() dto: SendMessageDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
    @Res() reply: FastifyReply,
  ): Promise<void> {
    // 先完成鉴权/归属/校验；失败时仍由全局过滤器返回 JSON 错误。
    const result = await this.ai.chat(id, dto ?? ({} as SendMessageDto), user, meta);
    this.streamAnswer(reply, result);
  }

  @Post('messages/:id/feedback')
  @HttpCode(200)
  @Permissions('ai.feedback.write')
  feedback(
    @Param('id') id: string,
    @Body() dto: FeedbackDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.ai.feedback(id, dto, user, meta);
  }

  // ---------------------------------------------------------------- SSE

  private streamAnswer(reply: FastifyReply, result: ChatResult): void {
    reply.hijack();
    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });

    const events: SseEvent[] = [
      {
        event: 'meta',
        id: `${result.messageId}:0`,
        data: {
          enabled: result.enabled,
          requestId: result.requestId,
          messageId: result.messageId,
          conversationId: result.conversationId,
          mode: result.mode,
          model: result.model,
          degraded: result.degraded,
          replay: false,
        },
      },
      {
        event: 'delta',
        id: `${result.messageId}:1`,
        data: { messageId: result.messageId, seq: 1, text: result.text },
      },
    ];

    if (result.errorCode) {
      events.push({
        event: 'error',
        id: `${result.messageId}:2`,
        data: {
          requestId: result.requestId,
          messageId: result.messageId,
          code: result.errorCode,
          message: result.errorMessage ?? 'AI 暂时不可用',
          retryable: result.retryable ?? true,
        },
      });
    } else {
      result.citations.forEach((citation, index) => {
        events.push({
          event: 'citation',
          id: `${result.messageId}:${index + 2}`,
          data: {
            messageId: result.messageId,
            seq: index + 2,
            ...citation,
          },
        });
      });
      events.push({
        event: 'done',
        id: `${result.messageId}:${result.citations.length + 2}`,
        data: {
          enabled: result.enabled,
          requestId: result.requestId,
          messageId: result.messageId,
          finishReason: result.finishReason,
          partial: result.partial,
          usage: result.usage,
          latencyMs: result.latencyMs,
          citationCount: result.citations.length,
          degraded: result.degraded,
        },
      });
    }

    try {
      reply.raw.write('retry: 3000\n\n');
      for (const item of events) {
        if (item.id) reply.raw.write(`id: ${item.id}\n`);
        reply.raw.write(`event: ${item.event}\n`);
        reply.raw.write(`data: ${JSON.stringify(item.data)}\n\n`);
      }
    } finally {
      reply.raw.end();
    }
  }
}
