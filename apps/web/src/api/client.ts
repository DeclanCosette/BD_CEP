import type { ApiErrorBody } from '@bd/shared';

const BASE = import.meta.env.VITE_API_BASE ?? '/api/v1';
const TOKEN_KEY = 'bd.access-token';

let accessToken: string | null = localStorage.getItem(TOKEN_KEY);
let refreshPromise: Promise<boolean> | null = null;

export function getAccessToken(): string | null {
  return accessToken;
}

export function setAccessToken(token: string | null): void {
  accessToken = token;
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details?: unknown;
  readonly requestId?: string;

  constructor(status: number, body: Partial<ApiErrorBody>) {
    super(body.message ?? `请求失败（${status}）`);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code ?? 'INTERNAL_ERROR';
    this.details = body.details;
    this.requestId = body.requestId;
  }
}

export type Query = Record<string, string | number | boolean | null | undefined>;

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  query?: Query;
  headers?: Record<string, string>;
  signal?: AbortSignal;
  /** 默认 true：401 时尝试静默刷新一次 */
  retryOn401?: boolean;
}

function readCookie(name: string): string | null {
  const match = document.cookie.split('; ').find((row) => row.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : null;
}

export function buildQuery(query?: Query): string {
  if (!query) return '';
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined || value === null || value === '') continue;
    params.set(key, String(value));
  }
  const text = params.toString();
  return text ? `?${text}` : '';
}

async function rawFetch(path: string, options: ApiOptions = {}): Promise<Response> {
  const headers: Record<string, string> = { Accept: 'application/json', ...options.headers };
  let body: BodyInit | undefined;

  if (options.body instanceof FormData) {
    body = options.body;
  } else if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(options.body);
  }

  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

  return fetch(`${BASE}${path}${buildQuery(options.query)}`, {
    method: options.method ?? 'GET',
    headers,
    body,
    signal: options.signal,
    credentials: 'include',
  });
}

async function refreshAccessToken(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = (async () => {
      try {
        const csrf = readCookie('bd_csrf');
        const res = await fetch(`${BASE}/auth/refresh`, {
          method: 'POST',
          credentials: 'include',
          headers: {
            Accept: 'application/json',
            ...(csrf ? { 'X-CSRF-Token': csrf } : {}),
          },
        });
        if (!res.ok) return false;
        const json = (await res.json()) as { accessToken?: string };
        if (!json.accessToken) return false;
        setAccessToken(json.accessToken);
        return true;
      } catch {
        return false;
      } finally {
        refreshPromise = null;
      }
    })();
  }
  return refreshPromise;
}

async function parseError(res: Response): Promise<ApiError> {
  let body: Partial<ApiErrorBody> = {};
  try {
    body = (await res.json()) as Partial<ApiErrorBody>;
  } catch {
    body = { code: 'INTERNAL_ERROR', message: res.statusText };
  }
  return new ApiError(res.status, body);
}

function isAuthPath(path: string): boolean {
  return path.startsWith('/auth/');
}

export async function api<T>(path: string, options: ApiOptions = {}): Promise<T> {
  let res = await rawFetch(path, options);

  if (res.status === 401 && options.retryOn401 !== false && !isAuthPath(path)) {
    if (await refreshAccessToken()) res = await rawFetch(path, options);
  }

  if (!res.ok) throw await parseError(res);
  if (res.status === 204) return undefined as T;

  const type = res.headers.get('content-type') ?? '';
  if (!type.includes('application/json')) return (await res.text()) as unknown as T;
  return (await res.json()) as T;
}

/** 需要读取 ETag / 状态码时使用。 */
export async function apiResponse(path: string, options: ApiOptions = {}): Promise<Response> {
  let res = await rawFetch(path, options);
  if (res.status === 401 && options.retryOn401 !== false && !isAuthPath(path)) {
    if (await refreshAccessToken()) res = await rawFetch(path, options);
  }
  if (!res.ok) throw await parseError(res);
  return res;
}

export interface SseHandlers {
  onEvent?: (event: string, data: unknown) => void;
  onError?: (error: ApiError) => void;
  signal?: AbortSignal;
}

/** 消费 text/event-stream；事件名默认 message。 */
export async function openSse(path: string, body: unknown, handlers: SseHandlers = {}): Promise<void> {
  const res = await rawFetch(path, {
    method: 'POST',
    body,
    signal: handlers.signal,
    headers: { Accept: 'text/event-stream' },
  });

  if (!res.ok) {
    const error = await parseError(res);
    handlers.onError?.(error);
    throw error;
  }
  if (!res.body) return;

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const dispatch = (block: string) => {
    let event = 'message';
    const dataLines: string[] = [];
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith('event:')) event = line.slice(6).trim();
      else if (line.startsWith('data:')) dataLines.push(line.slice(5).trimStart());
    }
    if (!dataLines.length) return;
    const raw = dataLines.join('\n');
    if (raw === '[DONE]') return;
    let data: unknown = raw;
    try {
      data = JSON.parse(raw);
    } catch {
      /* 保留纯文本 */
    }
    handlers.onEvent?.(event, data);
  };

  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index = buffer.indexOf('\n\n');
    while (index !== -1) {
      dispatch(buffer.slice(0, index));
      buffer = buffer.slice(index + 2);
      index = buffer.indexOf('\n\n');
    }
  }
  if (buffer.trim()) dispatch(buffer);
}
