import { inflateRawSync } from 'node:zlib';

interface ZipEntry {
  name: string;
  method: number;
  offset: number;
  compressedSize: number;
}

function readZip(buffer: Buffer): Map<string, Buffer> {
  const eocd = buffer.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < 0) throw new Error('不是有效的 xlsx 文件');
  const count = buffer.readUInt16LE(eocd + 10);
  const cdOffset = buffer.readUInt32LE(eocd + 16);
  const entries: ZipEntry[] = [];
  let p = cdOffset;
  for (let i = 0; i < count; i++) {
    if (buffer.readUInt32LE(p) !== 0x02014b50) break;
    const method = buffer.readUInt16LE(p + 10);
    const compressedSize = buffer.readUInt32LE(p + 20);
    const nameLen = buffer.readUInt16LE(p + 28);
    const extraLen = buffer.readUInt16LE(p + 30);
    const commentLen = buffer.readUInt16LE(p + 32);
    const offset = buffer.readUInt32LE(p + 42);
    const name = buffer.slice(p + 46, p + 46 + nameLen).toString('utf8');
    entries.push({ name, method, offset, compressedSize });
    p += 46 + nameLen + extraLen + commentLen;
  }
  const files = new Map<string, Buffer>();
  for (const entry of entries) {
    const local = entry.offset;
    if (buffer.readUInt32LE(local) !== 0x04034b50) continue;
    const nameLen = buffer.readUInt16LE(local + 26);
    const extraLen = buffer.readUInt16LE(local + 28);
    const start = local + 30 + nameLen + extraLen;
    const raw = buffer.slice(start, start + entry.compressedSize);
    files.set(entry.name, entry.method === 8 ? inflateRawSync(raw) : raw);
  }
  return files;
}

function decodeXml(text: string): string {
  return text
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/_x000D_/g, '');
}

function textOf(xml: string): string {
  return decodeXml(xml.replace(/<[^>]+>/g, ''));
}

function sharedStrings(files: Map<string, Buffer>): string[] {
  const raw = files.get('xl/sharedStrings.xml');
  if (!raw) return [];
  const xml = raw.toString('utf8');
  const out: string[] = [];
  for (const si of xml.split('<si>').slice(1)) {
    const chunk = si.split('</si>')[0] ?? '';
    out.push(textOf(chunk));
  }
  return out;
}

function columnIndex(ref: string): number {
  const letters = ref.replace(/\d+/g, '').toUpperCase();
  let index = 0;
  for (const ch of letters) index = index * 26 + (ch.charCodeAt(0) - 64);
  return index - 1;
}

/** 读取首个工作表的行；只支持文本/数字单元格，够模板导入使用。 */
export function parseXlsx(buffer: Buffer): string[][] {
  const files = readZip(buffer);
  const sheetName = [...files.keys()].find((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name));
  if (!sheetName) throw new Error('xlsx 中找不到工作表');
  const xml = files.get(sheetName)!.toString('utf8');
  const strings = sharedStrings(files);
  const rows: string[][] = [];
  for (const rowXml of xml.split(/<row\b/).slice(1)) {
    const cells: string[] = [];
    for (const cellXml of rowXml.split(/<c\b/).slice(1)) {
      const refMatch = cellXml.match(/\br="([A-Z]+\d+)"/);
      const col = refMatch ? columnIndex(refMatch[1]) : cells.length;
      const type = cellXml.match(/\bt="([^"]+)"/)?.[1];
      let value = '';
      if (type === 'inlineStr') {
        value = textOf(cellXml);
      } else {
        const v = cellXml.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? '';
        value = type === 's' ? strings[Number(v)] ?? '' : decodeXml(v);
      }
      cells[col] = value.trim();
    }
    if (cells.some((cell) => cell && cell.length)) rows.push(cells);
  }
  return rows;
}

export interface MultipartPart {
  name: string;
  filename?: string;
  data: Buffer;
}

/** 解析 multipart/form-data（无需第三方依赖）。 */
export function parseMultipart(body: Buffer, contentType: string): MultipartPart[] {
  const boundary = contentType.match(/boundary=("?)([^";]+)\1/)?.[2];
  if (!boundary) throw new Error('缺少 multipart boundary');
  const delimiter = Buffer.from(`--${boundary}`);
  const parts: MultipartPart[] = [];
  let index = body.indexOf(delimiter);
  while (index !== -1) {
    const next = body.indexOf(delimiter, index + delimiter.length);
    if (next === -1) break;
    const chunk = body.slice(index + delimiter.length + 2, next - 2);
    const headerEnd = chunk.indexOf('\r\n\r\n');
    if (headerEnd > 0) {
      const headers = chunk.slice(0, headerEnd).toString('utf8');
      const name = headers.match(/name="([^"]+)"/)?.[1] ?? '';
      const filename = headers.match(/filename="([^"]*)"/)?.[1];
      const data = chunk.slice(headerEnd + 4);
      if (name) parts.push({ name, filename, data });
    }
    index = next;
  }
  return parts;
}
