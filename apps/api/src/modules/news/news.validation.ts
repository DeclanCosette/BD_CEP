import { DomainError } from '../../common/errors';
import type { NewsBlock } from './news.mapper';

const CATEGORY_LABELS: Record<string, string> = {
  company_news: '公司要闻',
  notice: '通知公告',
  culture: '文化活动',
  industry: '行业观察',
};

const CATEGORY_ALIASES: Record<string, string> = {
  公司要闻: 'company_news',
  通知公告: 'notice',
  文化活动: 'culture',
  行业观察: 'industry',
};

export function normalizeCategory(raw: string): string | null {
  if (!raw) return null;
  const value = raw.trim();
  if (CATEGORY_LABELS[value]) return value;
  return CATEGORY_ALIASES[value] ?? null;
}

export function categoryLabel(code: string): string {
  return CATEGORY_LABELS[code] ?? code;
}

export function invalidCategory(): never {
  throw new DomainError('VALIDATION_FAILED', '分类不可用', { code: 'NEWS_INVALID_CATEGORY' }, 422);
}

const MAX_BLOCKS = 400;

function fail(message: string, details?: Record<string, unknown>): never {
  throw new DomainError('VALIDATION_FAILED', message, { code: 'NEWS_VALIDATION_FAILED', ...details }, 422);
}

/** 校验并规范化内容块；图片块只保留 mediaId/alt/caption。 */
export function validateBody(input: unknown): NewsBlock[] {
  if (!Array.isArray(input)) fail('正文格式不正确', { field: 'body' });
  if (input.length > MAX_BLOCKS) fail('正文内容块过多', { field: 'body' });
  const blocks: NewsBlock[] = [];
  let images = 0;
  for (let i = 0; i < input.length; i++) {
    const raw = input[i] as Record<string, unknown> | null;
    if (!raw || typeof raw !== 'object') fail(`第 ${i + 1} 个内容块格式不正确`, { field: 'body' });
    const type = String(raw.type ?? '');
    switch (type) {
      case 'paragraph': {
        const text = String(raw.text ?? '').trim();
        if (!text || text.length > 2000) fail(`第 ${i + 1} 段正文长度不合法`, { field: 'body' });
        blocks.push({ type, text });
        break;
      }
      case 'heading': {
        const text = String(raw.text ?? '').trim();
        const level = Number(raw.level ?? 2);
        if (!text || text.length > 80 || (level !== 2 && level !== 3)) {
          fail(`第 ${i + 1} 个标题块格式不正确`, { field: 'body' });
        }
        blocks.push({ type, level, text });
        break;
      }
      case 'image': {
        const mediaId = String(raw.mediaId ?? '').trim();
        if (!mediaId) fail(`第 ${i + 1} 张图片缺少 mediaId`, { field: 'body' });
        images += 1;
        if (images > 20) fail('正文图片超过 20 张', { field: 'body' });
        const block: NewsBlock = { type, mediaId };
        if (typeof raw.alt === 'string') block.alt = raw.alt.slice(0, 200);
        if (typeof raw.caption === 'string') block.caption = raw.caption.slice(0, 200);
        if (typeof raw.url === 'string') block.url = raw.url;
        if (typeof raw.width === 'number') block.width = raw.width;
        if (typeof raw.height === 'number') block.height = raw.height;
        blocks.push(block);
        break;
      }
      case 'quote': {
        const text = String(raw.text ?? '').trim();
        if (!text || text.length > 500) fail(`第 ${i + 1} 个引用块格式不正确`, { field: 'body' });
        const block: NewsBlock = { type, text };
        if (typeof raw.cite === 'string') block.cite = raw.cite.slice(0, 120);
        blocks.push(block);
        break;
      }
      case 'list': {
        const items = Array.isArray(raw.items) ? raw.items.map((v) => String(v ?? '').trim()).filter(Boolean) : [];
        if (items.length === 0 || items.length > 20 || items.some((it) => it.length > 200)) {
          fail(`第 ${i + 1} 个列表块格式不正确`, { field: 'body' });
        }
        blocks.push({ type, ordered: Boolean(raw.ordered), items });
        break;
      }
      case 'table': {
        const headers = Array.isArray(raw.headers) ? raw.headers.map((v) => String(v ?? '')) : [];
        const rows = Array.isArray(raw.rows) ? (raw.rows as unknown[]) : [];
        if (!headers.length || headers.length > 8 || rows.length > 20) {
          fail(`第 ${i + 1} 个表格块格式不正确`, { field: 'body' });
        }
        const normalized = rows.map((row) =>
          Array.isArray(row) ? row.slice(0, 8).map((cell) => String(cell ?? '').slice(0, 200)) : [],
        );
        blocks.push({ type, headers: headers.slice(0, 8), rows: normalized });
        break;
      }
      case 'link': {
        const text = String(raw.text ?? '').trim();
        const href = String(raw.href ?? '').trim();
        if (!text || !/^(https?:\/\/|\/)/.test(href)) fail(`第 ${i + 1} 个链接块格式不正确`, { field: 'body' });
        blocks.push({ type, text, href });
        break;
      }
      default:
        fail(`不支持的内容块类型：${type || '未知'}`, { field: 'body' });
    }
  }
  if (JSON.stringify(blocks).length > 100 * 1024) fail('正文超过 100KB', { field: 'body' });
  return blocks;
}

export function plainText(body: NewsBlock[]): string {
  const parts: string[] = [];
  for (const block of body) {
    if ((block.type === 'paragraph' || block.type === 'heading' || block.type === 'quote') && block.text) {
      parts.push(block.text);
    } else if (block.type === 'list') parts.push((block.items ?? []).join(' '));
  }
  return parts.join('\n').replace(/\s+/g, ' ').trim();
}

export function deriveSummary(body: NewsBlock[]): string {
  const paragraph = body.find((block) => block.type === 'paragraph' && block.text);
  const text = plainText(paragraph ? [paragraph] : body).slice(0, 80);
  return text ? `${text}…` : '';
}

export function validateTags(tags: string[]): string[] {
  if (tags.length > 5) fail('标签最多 5 个', { field: 'tags' });
  const clean = tags.map((t) => t.trim()).filter(Boolean);
  if (clean.some((t) => t.length > 10)) fail('单个标签不超过 10 字', { field: 'tags' });
  return [...new Set(clean)];
}

export function validateTitle(title: string): string {
  const value = title.trim();
  if (value.length < 5 || value.length > 80) fail('标题需为 5—80 字', { field: 'title' });
  return value;
}

export function validateSummary(summary: string | null | undefined): string | null {
  if (summary === null || summary === undefined) return null;
  const value = summary.trim();
  if (value.length > 120) fail('摘要不超过 120 字', { field: 'summary' });
  return value || null;
}
