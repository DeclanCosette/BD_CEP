import { HttpException } from '@nestjs/common';
import { ERROR_CODES, type ErrorCode } from '@bd/shared';

/** 业务异常：统一带字符串错误码，由 AllExceptionsFilter 序列化为契约错误体。 */
export class DomainError extends HttpException {
  readonly code: ErrorCode | string;
  readonly details?: Record<string, unknown>;

  constructor(
    code: ErrorCode | string,
    message: string,
    details?: Record<string, unknown>,
    status?: number,
  ) {
    const mapped = (ERROR_CODES as Record<string, number>)[code];
    super({ code, message, details }, status ?? mapped ?? 400);
    this.code = code;
    this.details = details;
  }
}

export function badRequest(message: string, details?: Record<string, unknown>): never {
  throw new DomainError('VALIDATION_FAILED', message, details, 422);
}

export function notFound(code: ErrorCode | string, message = '内容不存在或已被删除'): never {
  throw new DomainError(code, message, undefined, (ERROR_CODES as Record<string, number>)[code] ?? 404);
}

export function forbidden(code: ErrorCode | string = 'FORBIDDEN_ROLE', message = '没有访问权限'): never {
  throw new DomainError(code, message, undefined, (ERROR_CODES as Record<string, number>)[code] ?? 403);
}
