import '@fastify/cookie';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { REFRESH_COOKIE, CSRF_COOKIE } from '../../common/constants';
import { CurrentUser, Permissions, Public, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { DomainError } from '../../common/errors';
import { AuthService } from './auth.service';
import { WecomService } from './wecom.service';
import {
  DevLoginDto,
  LogoutDto,
  RefreshDto,
  RevokeAllDto,
  WecomAuthorizeDto,
  WecomExchangeDto,
} from './dto';

type CookieRequest = FastifyRequest & { cookies?: Record<string, string | undefined> };
type CookieReply = FastifyReply & {
  setCookie(name: string, value: string, options?: Record<string, unknown>): void;
  clearCookie(name: string, options?: Record<string, unknown>): void;
};

@Controller()
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly wecom: WecomService,
    private readonly config: ConfigService,
  ) {}

  // ---------- 开发登录（仅本地） ----------

  @Public()
  @Post('auth/dev-login')
  async devLogin(
    @Body() dto: DevLoginDto,
    @ReqMeta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    let result;
    if (dto.username) {
      result = await this.auth.passwordLogin(dto.username, dto.password ?? '', meta);
    } else if (dto.wecomUserId) {
      result = await this.auth.devLogin(dto.wecomUserId, meta);
    } else {
      throw new DomainError('VALIDATION_FAILED', '请提供账号密码或开发登录身份', undefined, 422);
    }
    this.setAuthCookies(reply, result.refreshToken);
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: result.user,
      session: result.session,
    };
  }

  // ---------- 企业微信 OAuth ----------

  @Public()
  @Post('auth/wecom/authorize')
  async authorize(@Body() dto: WecomAuthorizeDto) {
    const result = await this.wecom.buildAuthorizeUrl(dto.redirectUri, dto.redirect);
    return result;
  }

  @Public()
  @Post('auth/wecom/exchange')
  async exchange(
    @Body() dto: WecomExchangeDto,
    @ReqMeta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.auth.exchangeWecom(dto.code, dto.state, dto.redirectUri, meta);
    this.setAuthCookies(reply, result.refreshToken);
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: 900,
      user: result.user,
      session: result.session,
      redirectTo: result.redirectTo,
    };
  }

  // ---------- 会话 ----------

  @Public()
  @Post('auth/refresh')
  async refresh(
    @Req() req: CookieRequest,
    @Body() _dto: RefreshDto,
    @ReqMeta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    assertCsrf(req, req.headers['x-csrf-token'] as string | undefined);
    const raw = req.cookies?.[REFRESH_COOKIE];
    try {
      const result = await this.auth.refresh(raw, meta);
      this.setAuthCookies(reply, result.refreshToken);
      return {
        accessToken: result.accessToken,
        tokenType: 'Bearer',
        expiresIn: 900,
        session: result.session,
      };
    } catch (error) {
      this.clearAuthCookies(reply);
      throw error;
    }
  }

  @Public()
  @Post('auth/logout')
  @HttpCode(204)
  async logout(
    @Req() req: CookieRequest,
    @Body() dto: LogoutDto,
    @CurrentUser() user: JwtPayload | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ): Promise<void> {
    await this.auth.logout(req.cookies?.[REFRESH_COOKIE], dto?.allDevices ?? false, user?.sub);
    this.clearAuthCookies(reply);
  }

  @Get('me')
  async me(@CurrentUser() user: JwtPayload) {
    return this.auth.me(user.sub, user.sessionId);
  }

  @Get('auth/sessions')
  @Permissions('auth.session.read')
  async sessions(@CurrentUser() user: JwtPayload) {
    return this.auth.sessions(user.sub, user.sessionId);
  }

  @Post('auth/sessions/:id/revoke')
  @HttpCode(204)
  @Permissions('auth.session.revoke')
  async revoke(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.auth.revokeSession(user.sub, id, user.sub, meta);
  }

  @Post('auth/sessions/revoke-all')
  @Permissions('auth.session.revoke')
  async revokeAll(@CurrentUser() user: JwtPayload, @Body() dto: RevokeAllDto) {
    const exceptCurrent = dto?.exceptCurrent ?? true;
    const revokedCount = await this.auth.revokeAll(user.sub, exceptCurrent, user.sessionId);
    return { revokedCount, exceptCurrent };
  }

  // ---------- Cookie ----------

  private setAuthCookies(reply: FastifyReply, refreshToken: string): void {
    const cookieReply = reply as CookieReply;
    const secure = this.config.get<string>('NODE_ENV') === 'production';
    cookieReply.setCookie(REFRESH_COOKIE, refreshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure,
      path: '/api/v1/auth',
      maxAge: 7 * 24 * 60 * 60,
    });
    // 双提交 CSRF：前端读取该 Cookie 并放入 X-CSRF-Token。
    cookieReply.setCookie(CSRF_COOKIE, refreshToken.slice(0, 24), {
      httpOnly: false,
      sameSite: 'lax',
      secure,
      path: '/',
      maxAge: 7 * 24 * 60 * 60,
    });
  }

  private clearAuthCookies(reply: FastifyReply): void {
    const cookieReply = reply as CookieReply;
    cookieReply.clearCookie(REFRESH_COOKIE, { path: '/api/v1/auth' });
    cookieReply.clearCookie(CSRF_COOKIE, { path: '/' });
  }
}

export function assertCsrf(req: CookieRequest, headerValue?: string): void {
  const expected = req.cookies?.[CSRF_COOKIE];
  if (!expected || !headerValue || expected !== headerValue) {
    throw new DomainError('AUTH_CSRF_INVALID', 'CSRF 校验失败', undefined, 403);
  }
}
