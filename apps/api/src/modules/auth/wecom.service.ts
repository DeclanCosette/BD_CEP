import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomBytes } from 'node:crypto';
import { DomainError } from '../../common/errors';

interface WecomToken {
  value: string;
  expiresAt: number;
}

interface WecomUserInfo {
  wecomUserId: string;
  name: string;
  deptWecomIds: number[];
  title: string | null;
}

export interface AuthorizeResult {
  authorizeUrl: string;
  state: string;
  expiresIn: number;
}

/** 企业微信 OAuth（snsapi_base）与通讯录读取；未配置时 enabled=false。 */
@Injectable()
export class WecomService {
  private tokenCache: WecomToken | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly jwt: JwtService,
  ) {}

  private get corpId(): string {
    return this.config.get<string>('WECOM_CORP_ID') ?? '';
  }

  private get corpSecret(): string {
    return this.config.get<string>('WECOM_CORP_SECRET') ?? '';
  }

  get enabled(): boolean {
    return Boolean(this.corpId && this.corpSecret);
  }

  async buildAuthorizeUrl(redirectUri: string, redirect?: string): Promise<AuthorizeResult> {
    if (!this.enabled) {
      throw new DomainError('AUTH_WECOM_UNAVAILABLE', '企业微信登录尚未配置', undefined, 503);
    }
    const allowlist = (this.config.get<string>('WECOM_REDIRECT_ALLOWLIST') ?? '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);
    const webOrigin = this.config.get<string>('WEB_ORIGIN') ?? 'http://localhost:5173';
    const fallback = this.config.get<string>('WECOM_REDIRECT_URI') ?? `${webOrigin}/login`;
    const target = redirectUri || fallback;

    if (allowlist.length && !allowlist.includes(target)) {
      throw new DomainError('VALIDATION_FAILED', 'redirectUri 不在白名单内', { redirectUri: target }, 422);
    }

    const state = randomBytes(24).toString('base64url');
    await this.jwt.signAsync({ state, redirectUri: target, redirect: redirect ?? '/home' }, { expiresIn: '10m' });

    const params = new URLSearchParams({
      appid: this.corpId,
      redirect_uri: target,
      response_type: 'code',
      scope: 'snsapi_base',
      state,
      agentid: this.config.get<string>('WECOM_AGENT_ID') ?? '',
    });

    return {
      authorizeUrl: `https://open.weixin.qq.com/connect/oauth2/authorize?${params.toString()}#wechat_redirect`,
      state,
      expiresIn: 600,
    };
  }

  /** 校验一次性 state，返回登录后应跳转的站内路径。 */
  async verifyState(state?: string): Promise<string | null> {
    if (!state) return null;
    try {
      const payload = await this.jwt.verifyAsync<{ redirect?: string }>(state);
      return payload.redirect ?? null;
    } catch {
      throw new DomainError('AUTH_STATE_INVALID', '登录状态已失效，请重新进入', undefined, 400);
    }
  }

  async resolveCode(code: string): Promise<WecomUserInfo> {
    if (!this.enabled) {
      throw new DomainError('AUTH_WECOM_UNAVAILABLE', '企业微信登录尚未配置', undefined, 503);
    }
    const token = await this.accessToken();
    const infoRes = await fetch(
      `https://qyapi.weixin.qq.com/cgi-bin/auth/getuserinfo?access_token=${encodeURIComponent(token)}&code=${encodeURIComponent(code)}`,
    );
    const info = (await infoRes.json()) as { errcode?: number; errmsg?: string; userid?: string };
    if (info.errcode || !info.userid) {
      throw new DomainError('AUTH_UNAUTHORIZED', info.errmsg ?? '企业微信授权失败', undefined, 401);
    }

    const userRes = await fetch(
      `https://qyapi.weixin.qq.com/cgi-bin/user/get?access_token=${encodeURIComponent(token)}&userid=${encodeURIComponent(info.userid)}`,
    );
    const user = (await userRes.json()) as {
      errcode?: number;
      errmsg?: string;
      name?: string;
      department?: number[];
      position?: string;
    };
    if (user.errcode) {
      throw new DomainError('AUTH_UNAUTHORIZED', user.errmsg ?? '读取企业微信通讯录失败', undefined, 401);
    }

    return {
      wecomUserId: info.userid,
      name: user.name ?? info.userid,
      deptWecomIds: user.department ?? [],
      title: user.position ?? null,
    };
  }

  private async accessToken(): Promise<string> {
    if (this.tokenCache && this.tokenCache.expiresAt > Date.now() + 60_000) return this.tokenCache.value;
    const res = await fetch(
      `https://qyapi.weixin.qq.com/cgi-bin/gettoken?corpid=${encodeURIComponent(this.corpId)}&corpsecret=${encodeURIComponent(this.corpSecret)}`,
    );
    const json = (await res.json()) as { errcode?: number; errmsg?: string; access_token?: string; expires_in?: number };
    if (json.errcode || !json.access_token) {
      throw new DomainError('AUTH_WECOM_UNAVAILABLE', json.errmsg ?? '企业微信 access_token 获取失败', undefined, 503);
    }
    this.tokenCache = {
      value: json.access_token,
      expiresAt: Date.now() + (json.expires_in ?? 7200) * 1000,
    };
    return this.tokenCache.value;
  }
}
