import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { FastifyRequest } from 'fastify';
import { DomainError } from '../errors';
import { IS_PUBLIC_KEY } from '../constants';
import type { JwtPayload } from '../request-types';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<FastifyRequest>();
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      throw new DomainError('AUTH_UNAUTHORIZED', '请先登录');
    }

    const token = header.slice('Bearer '.length).trim();
    try {
      const payload = await this.jwt.verifyAsync<JwtPayload>(token);
      if (!payload.sub) throw new Error('missing sub');
      req.user = payload;
      return true;
    } catch (error) {
      const name = (error as Error).name;
      if (name === 'TokenExpiredError') {
        throw new DomainError('AUTH_TOKEN_EXPIRED', '登录已过期，请刷新');
      }
      throw new DomainError('AUTH_UNAUTHORIZED', '登录已失效，请重新登录');
    }
  }
}
