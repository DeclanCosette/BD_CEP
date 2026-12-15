export interface DocBlock {
  type: string;
  level?: number;
  text?: string;
  items?: string[];
}

/** body 可能是 markdown 字符串、块数组或 { markdown } 结构。 */
export function normalizeDocBody(body: unknown): DocBlock[] {
  if (typeof body === 'string') return markdownToBlocks(body);
  if (Array.isArray(body)) return body as DocBlock[];
  if (body && typeof body === 'object') {
    const record = body as { blocks?: unknown; markdown?: unknown; md?: unknown; text?: unknown };
    if (Array.isArray(record.blocks)) return record.blocks as DocBlock[];
    for (const key of ['markdown', 'md', 'text'] as const) {
      if (typeof record[key] === 'string') return markdownToBlocks(record[key] as string);
    }
  }
  return [];
}

/** 轻量 markdown → RichBody 块，够用即可。 */
export function markdownToBlocks(markdown: string): DocBlock[] {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  const blocks: DocBlock[] = [];
  let paragraph: string[] = [];
  let list: string[] = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push({ type: 'paragraph', text: paragraph.join('\n') });
    paragraph = [];
  };
  const flushList = () => {
    if (!list.length) return;
    blocks.push({ type: 'list', items: list });
    list = [];
  };
  const flush = () => {
    flushParagraph();
    flushList();
  };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const text = line.trim();
    if (!text) {
      flush();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(text);
    if (heading) {
      flush();
      blocks.push({ type: 'heading', level: heading[1].length, text: heading[2] });
      continue;
    }
    if (/^(---|\*\*\*|___)$/.test(text)) {
      flush();
      blocks.push({ type: 'divider' });
      continue;
    }
    const quote = /^>\s?(.*)$/.exec(text);
    if (quote) {
      flushParagraph();
      flushList();
      blocks.push({ type: 'quote', text: quote[1] });
      continue;
    }
    const bullet = /^(?:[-*+]|\d+[.)])\s+(.*)$/.exec(text);
    if (bullet) {
      flushParagraph();
      list.push(bullet[1]);
      continue;
    }
    flushList();
    paragraph.push(text);
  }
  flush();
  return blocks;
}
