import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { Prisma } from '@prisma/client';
import type { ApiErrorBody, ErrorCode } from '@bd/shared';
import { DomainError } from '../errors';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('ExceptionFilter');

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<FastifyRequest>();
    const reply = ctx.getResponse<FastifyReply>();
    const requestId = req.requestId ?? '';

    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let body: ApiErrorBody = {
      code: 'INTERNAL_ERROR',
      message: '服务开小差了，请稍后重试',
      requestId,
    };

    if (exception instanceof DomainError) {
      status = exception.getStatus();
      body = {
        code: exception.code,
        message: (exception.getResponse() as { message?: string }).message ?? '请求失败',
        details: exception.details,
        requestId,
      };
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const raw = exception.getResponse();
      if (typeof raw === 'string') {
        body = { code: this.defaultCode(status), message: raw, requestId };
      } else {
        const obj = raw as Record<string, unknown>;
        const message = obj.message;
        if (Array.isArray(message)) {
          body = {
            code: 'VALIDATION_FAILED',
            message: '请求参数校验失败',
            details: { errors: message },
            requestId,
          };
          status = 422;
        } else {
          body = {
            code: (obj.code as string) ?? this.defaultCode(status),
            message: typeof message === 'string' ? message : exception.message,
            details: obj.details as Record<string, unknown> | undefined,
            requestId,
          };
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        status = 409;
        body = { code: 'CONFLICT_DUPLICATE', message: '数据已存在', details: { target: exception.meta?.target as unknown }, requestId };
      } else if (exception.code === 'P2025') {
        status = 404;
        body = { code: 'NOT_FOUND', message: '内容不存在或已被删除', requestId };
      } else {
        this.logger.error(`Prisma ${exception.code}: ${exception.message}`, exception.stack);
      }
    } else {
      const err = exception as Error;
      this.logger.error(err?.message ?? 'unknown error', err?.stack);
    }

    void reply.status(status).send(body);
  }

  private defaultCode(status: number): ErrorCode | string {
    switch (status) {
      case 401:
        return 'AUTH_UNAUTHORIZED';
      case 403:
        return 'FORBIDDEN_ROLE';
      case 404:
        return 'NOT_FOUND';
      case 409:
        return 'CONFLICT_VERSION';
      case 422:
        return 'VALIDATION_FAILED';
      case 429:
        return 'RATE_LIMITED';
      default:
        return status >= 500 ? 'INTERNAL_ERROR' : 'VALIDATION_FAILED';
    }
  }
}
