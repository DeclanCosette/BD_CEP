const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export function parseDate(value?: string | number | Date | null): Date | null {
  if (value === undefined || value === null || value === '') return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatDate(value?: string | number | Date | null, withYear = true): string {
  const date = parseDate(value);
  if (!date) return '';
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return withYear ? `${y}.${m}.${d}` : `${m}.${d}`;
}

export function formatDateTime(value?: string | number | Date | null): string {
  const date = parseDate(value);
  if (!date) return '';
  const hh = `${date.getHours()}`.padStart(2, '0');
  const mm = `${date.getMinutes()}`.padStart(2, '0');
  return `${formatDate(date)} ${hh}:${mm}`;
}

export function formatTime(value?: string | number | Date | null): string {
  const date = parseDate(value);
  if (!date) return '';
  return `${`${date.getHours()}`.padStart(2, '0')}:${`${date.getMinutes()}`.padStart(2, '0')}`;
}

export function weekday(value?: string | number | Date | null): string {
  const date = parseDate(value);
  return date ? WEEKDAYS[date.getDay()] : '';
}

export function relativeTime(value?: string | number | Date | null): string {
  const date = parseDate(value);
  if (!date) return '';
  const diff = Date.now() - date.getTime();
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;

  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 7 * day) return `${Math.floor(diff / day)} 天前`;
  return formatDate(date, date.getFullYear() !== new Date().getFullYear());
}

export function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function daysUntil(value?: string | number | Date | null): number | null {
  const date = parseDate(value);
  if (!date) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(date);
  target.setHours(0, 0, 0, 0);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

export function greeting(now = new Date()): string {
  const hour = now.getHours();
  if (hour < 6) return '夜深了';
  if (hour < 11) return '早上好';
  if (hour < 14) return '中午好';
  if (hour < 18) return '下午好';
  return '晚上好';
}

export function monthDay(value?: string | number | Date | null): { month: string; day: string } {
  const date = parseDate(value);
  if (!date) return { month: '--', day: '--' };
  return {
    month: `${date.getMonth() + 1} 月`,
    day: `${date.getDate()}`.padStart(2, '0'),
  };
}
