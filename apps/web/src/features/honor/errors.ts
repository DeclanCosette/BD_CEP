import { ApiError } from '@/api/client';

/** 提取后端错误信息：优先 details.errors[0]（422 校验详情），其次 message。 */
export function honorErrorText(e: unknown, fallback = '请求失败，请稍后重试'): string {
  if (!(e instanceof ApiError)) return fallback;
  const details = e.details as { errors?: unknown } | undefined;
  const errors = details?.errors;
  if (Array.isArray(errors)) {
    for (const item of errors) {
      if (typeof item === 'string' && item.trim()) return item;
      if (item && typeof item === 'object') {
        const constraints = (item as { constraints?: Record<string, string> }).constraints;
        if (constraints) {
          const first = Object.values(constraints).find((v) => typeof v === 'string' && v.trim());
          if (first) return first;
        }
      }
    }
  }
  return e.message || fallback;
}
