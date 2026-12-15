import { ACCOUNTS, type AccountKey } from './accounts';

export const API_BASE = process.env.API_BASE ?? 'http://localhost:3000/api/v1';

export interface ApiResult<T = unknown> {
  status: number;
  data: T;
  headers: Headers;
}

export interface RequestOptions {
  token?: string;
  body?: unknown;
  headers?: Record<string, string>;
}

export async function api<T = unknown>(
  method: string,
  path: string,
  options: RequestOptions = {},
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = { ...(options.headers ?? {}) };
  if (options.token) headers.Authorization = `Bearer ${options.token}`;
  let body: string | undefined;
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const res = await fetch(url, { method, headers, body });
  const text = await res.text();
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = text;
    }
  }
  return { status: res.status, data: data as T, headers: res.headers };
}

export async function loginByUsername(username: string, password: string): Promise<string> {
  const res = await api<{ accessToken?: string }>('POST', '/auth/dev-login', {
    body: { username, password },
  });
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(`login failed for ${username}: ${res.status} ${JSON.stringify(res.data)}`);
  }
  if (!res.data.accessToken) throw new Error(`login response missing accessToken for ${username}`);
  return res.data.accessToken;
}

export async function loginByWecom(wecomUserId: string): Promise<string> {
  const res = await api<{ accessToken?: string }>('POST', '/auth/dev-login', {
    body: { wecomUserId },
  });
  if (res.status !== 200 && res.status !== 201) {
    throw new Error(`dev-login failed for ${wecomUserId}: ${res.status} ${JSON.stringify(res.data)}`);
  }
  if (!res.data.accessToken) throw new Error(`dev-login response missing accessToken for ${wecomUserId}`);
  return res.data.accessToken;
}

export async function loginAs(key: AccountKey): Promise<string> {
  const account = ACCOUNTS[key];
  return loginByUsername(account.username, account.password);
}

export interface JwtPayload {
  sub: string;
  role: string;
  permissions: string[];
  [key: string]: unknown;
}

export function decodeJwt(token: string): JwtPayload {
  const part = token.split('.')[1];
  if (!part) throw new Error('invalid jwt');
  const json = Buffer.from(part.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
  return JSON.parse(json) as JwtPayload;
}

export function uniqueText(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function idempotencyKey(): string {
  return `test-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}
