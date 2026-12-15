import { formatDate } from '@/lib/date';

const WARM = [
  ['#F4E8D9', '#E7D2B8'],
  ['#F6EEE4', '#E3CBB0'],
  ['#FBEDE4', '#EDCDB7'],
  ['#EFE3D4', '#DCC3A4'],
  ['#F3ECE3', '#E2CDB4'],
];

function hash(text: string): number {
  let value = 0;
  for (let i = 0; i < text.length; i++) value = (value * 31 + text.charCodeAt(i)) >>> 0;
  return value;
}

/** 无封面时的确定性暖色占位（与封面尺寸一致）。 */
export function placeholderStyle(seed: string): Record<string, string> {
  const [from, to] = WARM[hash(seed) % WARM.length];
  return { background: `linear-gradient(145deg, ${from}, ${to})` };
}

/** 列表日期：当年「M 月 D 日」，跨年带年份。 */
export function newsDate(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const sameYear = date.getFullYear() === new Date().getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  return sameYear ? `${month} 月 ${day} 日` : `${date.getFullYear()} 年 ${month} 月 ${day} 日`;
}

/** 详情日期：可带 HH:mm。 */
export function newsDateTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const hh = `${date.getHours()}`.padStart(2, '0');
  const mm = `${date.getMinutes()}`.padStart(2, '0');
  return `${newsDate(value)} ${hh}:${mm}`;
}

export function manageDate(value?: string | null): string {
  return value ? formatDate(value) : '';
}

export function issueLabel(issueNo?: number | null): string {
  return issueNo ? `第 ${issueNo} 期` : '';
}
