import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type {
  ApiSession,
  ApiUser,
  AuthExchangeResponse,
  MeResponse,
  Permission,
  Role,
  SessionList,
} from '@bd/shared';
import { DomainError } from '../../common/errors';
import { PrismaService } from '../../infra/prisma.service';
import { DirectoryService } from '../../infra/directory.service';
import { AuditService } from '../../infra/audit.service';
import { WecomService } from './wecom.service';
import { verifyPassword } from './password';
import type { JwtPayload } from '../../common/request-types';

const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const ACCESS_TTL_SECONDS = 15 * 60;

export interface AuthResult {
  accessToken: string;
  refreshToken: string;
  user: ApiUser;
  session: ApiSession;
  redirectTo?: string;
}

interface RequestMeta {
  ip?: string;
  ua?: string;
}

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly directory: DirectoryService,
    private readonly audit: AuditService,
    private readonly wecom: WecomService,
  ) {}

  get devLoginEnabled(): boolean {
    return (
      this.config.get<string>('ENABLE_DEV_LOGIN') === 'true' ||
      this.config.get<string>('NODE_ENV', 'development') !== 'production'
    );
  }

  async devLogin(wecomUserId: string, meta: RequestMeta): Promise<AuthResult> {
    if (!this.devLoginEnabled) {
      throw new DomainError('AUTH_UNAUTHORIZED', '开发登录未开启', undefined, 403);
    }
    const user = await this.prisma.user.findUnique({ where: { wecomUserId } });
    if (!user || user.deletedAt) {
      throw new DomainError('AUTH_UNAUTHORIZED', '用户不存在，请先执行种子数据', undefined, 401);
    }
    return this.startSession(user.id, meta);
  }

  /** 本地开发账号密码登录；生产环境 devLoginEnabled 为 false，不可用。 */
  async passwordLogin(username: string, password: string, meta: RequestMeta): Promise<AuthResult> {
    if (!this.devLoginEnabled) {
      throw new DomainError('AUTH_UNAUTHORIZED', '本地账号登录未开启', undefined, 403);
    }
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user || user.deletedAt || user.status !== 'active') {
      throw new DomainError('AUTH_UNAUTHORIZED', '账号或密码不正确', undefined, 401);
    }
    if (!verifyPassword(password, user.passwordHash)) {
      throw new DomainError('AUTH_UNAUTHORIZED', '账号或密码不正确', undefined, 401);
    }
    return this.startSession(user.id, meta);
  }

  async exchangeWecom(
    code: string,
    state: string | undefined,
    redirectUri: string | undefined,
    meta: RequestMeta,
  ): Promise<AuthResult> {
    if (!redirectUri) {
      throw new DomainError('AUTH_STATE_INVALID', '缺少 redirectUri', undefined, 400);
    }
    const redirect = await this.wecom.verifyState(state);
    const info = await this.wecom.resolveCode(code);

    let deptId: string | null = null;
    for (const wecomDeptId of info.deptWecomIds) {
      const dept = await this.prisma.department.findUnique({ where: { wecomDeptId: String(wecomDeptId) } });
      if (dept) {
        deptId = dept.id;
        break;
      }
    }

    const user = await this.directory.findOrCreateWecomUser({
      wecomUserId: info.wecomUserId,
      name: info.name,
      deptId,
      title: info.title,
    });
    const result = await this.startSession(user.id, meta);
    return { ...result, redirectTo: redirect ?? '/home' };
  }

  async refresh(rawToken: string | undefined, meta: RequestMeta): Promise<AuthResult> {
    if (!rawToken) throw new DomainError('AUTH_REFRESH_INVALID', '登录已失效，请重新登录', undefined, 401);
    const hash = this.hashToken(rawToken);
    const session = await this.prisma.session.findFirst({ where: { refreshTokenHash: hash } });

    if (!session) throw new DomainError('AUTH_REFRESH_INVALID', '登录已失效，请重新登录', undefined, 401);

    if (session.revokedAt) {
      // 旧 refresh token 被再次使用：判定为泄露，撤销整个会话族。
      await this.prisma.session.updateMany({
        where: { familyId: session.familyId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new DomainError('AUTH_SESSION_REVOKED', '会话已失效，请重新登录', undefined, 401);
    }

    if (session.expiresAt.getTime() < Date.now()) {
      throw new DomainError('AUTH_REFRESH_INVALID', '登录已过期，请重新登录', undefined, 401);
    }

    const user = await this.prisma.user.findUnique({ where: { id: session.userId } });
    if (!user || user.deletedAt || user.status !== 'active') {
      await this.prisma.session.updateMany({
        where: { userId: session.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      throw new DomainError('AUTH_UNAUTHORIZED', '账号已停用', undefined, 403);
    }

    const result = await this.issueTokens(user.id, user.role as Role, meta, session.familyId);
    await this.prisma.session.update({
      where: { id: session.id },
      data: { revokedAt: new Date(), replacedBy: result.sessionId, lastUsedAt: new Date() },
    });

    return {
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      user: result.user,
      session: result.session,
    };
  }

  async logout(rawToken: string | undefined, allDevices = false, userId?: string): Promise<void> {
    if (allDevices && userId) {
      await this.prisma.session.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      return;
    }
    if (!rawToken) return;
    await this.prisma.session.updateMany({
      where: { refreshTokenHash: this.hashToken(rawToken), revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  async me(userId: string, currentSessionId?: string): Promise<MeResponse> {
    const [user, permissions] = await Promise.all([
      this.buildApiUser(userId),
      this.directory.permissionsFor(userId),
    ]);
    const session = currentSessionId
      ? await this.prisma.session.findUnique({ where: { id: currentSessionId } })
      : null;
    const role = await this.prisma.role.findUnique({ where: { code: user.role } });

    return {
      user,
      permissions,
      permVersion: role?.version ?? 1,
      session: session
        ? this.toApiSession(session, true)
        : {
            id: 'current',
            issuedAt: new Date().toISOString(),
            expiresAt: new Date(Date.now() + ACCESS_TTL_SECONDS * 1000).toISOString(),
            current: true,
          },
    };
  }

  async sessions(userId: string, currentSessionId?: string): Promise<SessionList> {
    const rows = await this.prisma.session.findMany({
      where: { userId, revokedAt: null, expiresAt: { gt: new Date() } },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });
    return { items: rows.map((row) => this.toApiSession(row, row.id === currentSessionId)) };
  }

  async revokeSession(userId: string, sessionId: string, actorId: string, meta: RequestMeta): Promise<void> {
    const session = await this.prisma.session.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== userId) {
      throw new DomainError('AUTH_SESSION_NOT_FOUND', '会话不存在', undefined, 404);
    }    if (!session.revokedAt) {
      await this.prisma.session.update({ where: { id: sessionId }, data: { revokedAt: new Date() } });
    }
    await this.audit.record({
      actorId,
      action: 'auth.session.revoke',
      targetType: 'session',
      targetId: sessionId,
      ip: meta.ip,
      ua: meta.ua,
    });
  }

  async revokeAll(userId: string, exceptCurrent: boolean, currentSessionId?: string): Promise<number> {
    const result = await this.prisma.session.updateMany({
      where: {
        userId,
        revokedAt: null,
        ...(exceptCurrent && currentSessionId ? { id: { not: currentSessionId } } : {}),
      },
      data: { revokedAt: new Date() },
    });
    return result.count;
  }

  private async startSession(userId: string, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) throw new DomainError('AUTH_UNAUTHORIZED', '用户不存在', undefined, 401);
    if (user.status !== 'active') throw new DomainError('AUTH_UNAUTHORIZED', '账号已停用', undefined, 403);

    const issued = await this.issueTokens(userId, user.role as Role, meta, randomUUID());
    await this.prisma.user.update({ where: { id: userId }, data: { lastLoginAt: new Date() } });
    await this.audit.record({
      actorId: userId,
      action: 'auth.login',
      targetType: 'user',
      targetId: userId,
      ip: meta.ip,
      ua: meta.ua,
    });

    return {
      accessToken: issued.accessToken,
      refreshToken: issued.refreshToken,
      user: issued.user,
      session: issued.session,
    };
  }

  private async issueTokens(
    userId: string,
    role: Role,
    meta: RequestMeta,
    familyId: string,
  ): Promise<{ accessToken: string; refreshToken: string; sessionId: string; user: ApiUser; session: ApiSession }> {
    const permissions = await this.directory.permissionsFor(userId);
    const refreshToken = randomBytes(32).toString('base64url');
    const session = await this.prisma.session.create({
      data: {
        userId,
        refreshTokenHash: this.hashToken(refreshToken),
        familyId,
        expiresAt: new Date(Date.now() + REFRESH_TTL_MS),
        ip: meta.ip ?? null,
        ua: meta.ua ?? null,
        lastUsedAt: new Date(),
      },
    });

    const payload: JwtPayload = {
      sub: userId,
      role,
      permissions: permissions as Permission[],
      sessionId: session.id,
    };
    const accessToken = await this.jwt.signAsync(payload, { expiresIn: ACCESS_TTL_SECONDS });
    const user = await this.buildApiUser(userId);

    return {
      accessToken,
      refreshToken,
      sessionId: session.id,
      user,
      session: this.toApiSession(session, true),
    };
  }

  private async buildApiUser(userId: string): Promise<ApiUser> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.deletedAt) throw new DomainError('AUTH_UNAUTHORIZED', '用户不存在', undefined, 401);

    const dept = user.deptId
      ? await this.prisma.department.findUnique({ where: { id: user.deptId } })
      : null;

    let yearsOfService: number | null = null;
    if (user.hireDate) {
      const years = (Date.now() - user.hireDate.getTime()) / (365.25 * 24 * 3600 * 1000);
      yearsOfService = Math.max(0, Math.floor(years));
    }

    return {
      id: user.id,
      name: user.name,
      employeeNo: user.employeeNo,
      dept: dept ? { id: dept.id, name: dept.name, path: dept.path } : null,
      title: user.title,
      role: user.role as Role,
      status: user.status as 'active' | 'disabled',
      hireDate: user.hireDate?.toISOString() ?? null,
      yearsOfService,
      birthday: user.birthdayVisible && user.birthday ? user.birthday.toISOString() : null,
      avatarUrl: user.avatarKey ?? null,
    };
  }

  private toApiSession(
    row: { id: string; createdAt: Date; expiresAt: Date; ip: string | null; ua: string | null; lastUsedAt: Date | null },
    current: boolean,
  ): ApiSession {
    return {
      id: row.id,
      issuedAt: row.createdAt.toISOString(),
      expiresAt: row.expiresAt.toISOString(),
      current,
      ipMasked: maskIp(row.ip),
      uaSummary: summarizeUa(row.ua),
      createdAt: row.createdAt.toISOString(),
      lastUsedAt: row.lastUsedAt?.toISOString() ?? null,
    };
  }

  private hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
}

function maskIp(ip?: string | null): string | null {
  if (!ip) return null;
  if (ip.includes(':')) {
    const parts = ip.split(':');
    return `${parts.slice(0, 2).join(':')}:****`;
  }
  const parts = ip.split('.');
  return parts.length === 4 ? `${parts[0]}.${parts[1]}.*.*` : ip;
}

function summarizeUa(ua?: string | null): string | null {
  if (!ua) return null;
  if (/MicroMessenger/i.test(ua)) return '企业微信';
  if (/Edg\//i.test(ua)) return 'Edge';
  if (/Chrome\//i.test(ua)) return 'Chrome';
  if (/Safari\//i.test(ua)) return 'Safari';
  if (/Firefox\//i.test(ua)) return 'Firefox';
  return ua.slice(0, 40);
}
