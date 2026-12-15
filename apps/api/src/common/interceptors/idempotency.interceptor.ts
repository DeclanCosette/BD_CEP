import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { of, type Observable } from 'rxjs';
import { tap } from 'rxjs/operators';
import { IdempotencyService } from '../../infra/idempotency.service';
import { DomainError } from '../errors';

/** 幂等：仅当请求带 Idempotency-Key 时生效；同 key 同 body 返回首次结果。 */
@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  constructor(private readonly idempotency: IdempotencyService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const reply = context.switchToHttp().getResponse<FastifyReply>();
    const key = this.header(req, 'idempotency-key');
    if (!key) return next.handle();

    // SSE 流不做响应缓存
    if ((req.url ?? '').includes('/ai/')) return next.handle();

    const userId = req.user?.sub ?? 'anonymous';
    const storeKey = `${userId}:${req.method}:${req.url}:${key}`;
    const bodyHash = createHash('sha256')
      .update(JSON.stringify(req.body ?? {}))
      .digest('hex');

    const hit = this.idempotency.get(storeKey);
    if (hit) {
      if (hit.bodyHash !== bodyHash) {
        throw new DomainError(
          'CONFLICT_IDEMPOTENCY_KEY_REUSED',
          '幂等键已用于不同的请求体',
          undefined,
          409,
        );
      }
      void reply.status(hit.statusCode);
      return of(hit.body);
    }

    const startedAt = Date.now();
    return next.handle().pipe(
      tap((body) => {
        this.idempotency.set(storeKey, {
          bodyHash,
          body,
          statusCode: reply.statusCode,
          expiresAt: startedAt + 24 * 60 * 60 * 1000,
        });
      }),
    );
  }

  private header(req: FastifyRequest, name: string): string | undefined {
    const raw = req.headers[name];
    return Array.isArray(raw) ? raw[0] : raw;
  }
}
