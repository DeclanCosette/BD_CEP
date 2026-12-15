import { createParamDecorator, SetMetadata, type ExecutionContext } from '@nestjs/common';
import type { Permission } from '@bd/shared';
import { IS_PUBLIC_KEY, PERMISSIONS_KEY } from './constants';
import type { JwtPayload } from './request-types';

/** 标记无需登录的端点（登录回调、分享页等）。 */
export const Public = (): MethodDecorator & ClassDecorator => SetMetadata(IS_PUBLIC_KEY, true);

/** 声明端点所需权限码；缺省表示“登录即可”。 */
export const Permissions = (...permissions: Permission[]): MethodDecorator & ClassDecorator =>
  SetMetadata(PERMISSIONS_KEY, permissions);

/** 取当前登录用户 JWT 载荷。 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): JwtPayload => {
    const req = ctx.switchToHttp().getRequest();
    return req.user as JwtPayload;
  },
);

/** 取当前请求 ID。 */
export const RequestId = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const req = ctx.switchToHttp().getRequest();
    return req.requestId ?? '';
  },
);

export interface RequestMeta {
  ip?: string;
  ua?: string;
  requestId?: string;
}

export const ReqMeta = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RequestMeta => {
    const req = ctx.switchToHttp().getRequest();
    return {
      ip: req.ip,
      ua: typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'] : undefined,
      requestId: req.requestId,
    };
  },
);
