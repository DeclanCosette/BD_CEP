import { DomainError } from './errors';

export interface CursorPayload {
  [key: string]: unknown;
}

export function parseLimit(raw: unknown, fallback = 20, max = 100): number {
  const n = Number(raw ?? fallback);
  if (!Number.isFinite(n) || n <= 0) return fallback;
  return Math.min(Math.floor(n), max);
}

export function encodeCursor(payload: CursorPayload): string {
  return Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
}

export function decodeCursor<T extends CursorPayload>(cursor?: string): T | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString('utf8')) as T;
    if (!parsed || typeof parsed !== 'object') throw new Error('bad cursor');
    return parsed;
  } catch {
    throw new DomainError('VALIDATION_INVALID_CURSOR', '分页游标无效', undefined, 422);
  }
}

export function pageResult<T>(items: T[], nextCursor: string | null, total?: number) {
  return total === undefined ? { items, nextCursor } : { items, nextCursor, total };
}
