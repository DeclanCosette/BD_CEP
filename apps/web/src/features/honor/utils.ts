/** 荣誉榜本地日期/时间工具（界面使用本地时区，提交时转 ISO）。 */

export function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

/** Date → `YYYY-MM-DD`（本地日期，用于 input[type=date]）。 */
export function toDateInput(date: Date): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/** Date → `YYYY-MM-DD HH:mm`（本地时间展示）。 */
export function formatDateTimeLocal(date: Date): string {
  return `${toDateInput(date)} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

/** 组合本地日期 `YYYY-MM-DD` 与时间 `HH:mm`，返回 Date；无效返回 null。 */
export function combineLocalDateTime(dateText: string, timeText: string): Date | null {
  if (!dateText) return null;
  const [y, m, d] = dateText.split('-').map((x) => Number(x));
  const [hh, mm] = timeText.split(':').map((x) => Number(x));
  if (![y, m, d, hh, mm].every((n) => Number.isFinite(n))) return null;
  const result = new Date(y, m - 1, d, hh, mm, 0, 0);
  return Number.isNaN(result.getTime()) ? null : result;
}

/** ISO 字符串 → `M 月 D 日截止`（本地时区）。 */
export function formatDeadlineShort(iso: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日截止`;
}

/** 截止倒计时：还剩 N 天 [H 小时] / 已截止。 */
export function formatCountdown(iso: string | null): string {
  if (!iso) return '';
  const diff = new Date(iso).getTime() - Date.now();
  if (Number.isNaN(diff)) return '';
  if (diff <= 0) return '已截止';
  const days = Math.floor(diff / 86400_000);
  const hours = Math.floor((diff % 86400_000) / 3600_000);
  return days > 0 ? `还剩 ${days} 天 ${hours} 小时` : `还剩 ${hours} 小时`;
}
