import type { Permission, Role, SessionUser } from '@bd/shared';

export interface JwtPayload {
  sub: string;
  role: Role;
  permissions: Permission[];
  sessionId: string;
  iat?: number;
  exp?: number;
}

export interface AuthedRequest {
  user?: JwtPayload & { id?: string };
  requestId?: string;
  headers: Record<string, string | string[] | undefined>;
  ip?: string;
  body?: unknown;
  method: string;
  url: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: JwtPayload;
    requestId?: string;
  }
}

export type { SessionUser };
