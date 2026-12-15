import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const SECRET = process.env.NEWS_PREVIEW_SECRET ?? process.env.JWT_SECRET ?? 'dev-news-preview';

export function newShareToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

interface PreviewPayload {
  n: string;
  u: string;
  e: number;
}

function sign(text: string): string {
  return createHmac('sha256', SECRET).update(text).digest('base64url');
}

/** 预览 token：绑定 newsId + userId，30 分钟有效。 */
export function issuePreviewToken(newsId: string, userId: string, ttlMinutes = 30): { token: string; expiresAt: Date } {
  const expiresAt = new Date(Date.now() + ttlMinutes * 60_000);
  const payload: PreviewPayload = { n: newsId, u: userId, e: expiresAt.getTime() };
  const body = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  return { token: `pt_${body}.${sign(body)}`, expiresAt };
}

export function verifyPreviewToken(token: string, newsId: string, userId: string): boolean {
  if (!token.startsWith('pt_')) return false;
  const [body, signature] = token.slice(3).split('.');
  if (!body || !signature) return false;
  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return false;
  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PreviewPayload;
    return payload.n === newsId && payload.u === userId && payload.e > Date.now();
  } catch {
    return false;
  }
}
