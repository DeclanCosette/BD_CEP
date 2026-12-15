const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];

export interface FestivalDateParts {
  monthDay: string;
  weekday: string;
  year: string;
}

export function festivalDateParts(date?: string | null): FestivalDateParts {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(date ?? '');
  if (!match) return { monthDay: '', weekday: '', year: '' };
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const local = new Date(year, month - 1, day);
  return {
    monthDay: `${month} 月 ${day} 日`,
    weekday: WEEKDAYS[local.getDay()] ?? '',
    year: String(year),
  };
}

export function countdownLabel(daysLeft?: number | null, status?: string): string {
  if (status === 'ended') return '已结束';
  if (daysLeft === null || daysLeft === undefined) return '—';
  if (daysLeft <= 0) return '就是今天';
  return `${daysLeft} 天后`;
}

export function yearOf(date?: string | null): string {
  return festivalDateParts(date).year || String(new Date().getFullYear());
}

const ICON_LABELS: Record<string, string> = {
  sunrise: '旦',
  moon: '月',
  lantern: '灯',
  snow: '雪',
  flower: '花',
  leaf: '秋',
  star: '星',
  heart: '心',
};

/** 节日大字符号：优先用配置的中文字符，英文图标名映射为单字，兜底取节日名首字。 */
export function festivalMark(icon?: string | null, name?: string | null): string {
  const text = (icon ?? '').trim();
  if (text && !/^[a-z0-9_-]+$/i.test(text)) return text.slice(0, 2);
  if (text && ICON_LABELS[text.toLowerCase()]) return ICON_LABELS[text.toLowerCase()];
  const title = (name ?? '').trim();
  return title ? title.slice(0, 1) : '节';
}
