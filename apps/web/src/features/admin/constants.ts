/** 管理后台原型常量：今日条/快捷入口定义、年陈档位、日志文案映射。 */

export interface OrderItemDef {
  key: string;
  t: string;
  d: string;
  i: string;
}

export const TODAY_DEF: OrderItemDef[] = [
  { key: 'cards', t: '点赞卡', d: '去写一张', i: 'heart' },
  { key: 'care', t: '入司日与年陈', d: '祝福与咖啡券', i: 'gift' },
  { key: 'honor', t: '季度之星', d: '投票进行中', i: 'trophy' },
];

export const QUICK_DEF: OrderItemDef[] = [
  { key: 'news', t: '新闻动态', d: '公司要闻与通知', i: 'news' },
  { key: 'forum', t: '员工论坛', d: '聊聊工作与生活', i: 'forum' },
  { key: 'albums', t: '相册', d: '活动现场与日常', i: 'album' },
  { key: 'videos', t: '视频直播', d: '正在直播', i: 'video' },
  { key: 'docs', t: '知识库', d: '制度与产品', i: 'docs' },
  { key: 'qa', t: '不懂就问', d: '问题待回答', i: 'qa' },
  { key: 'polls', t: '投票', d: '进行中的投票', i: 'poll' },
  { key: 'ai', t: 'AI 咨询', d: '问一句就有答案', i: 'ai' },
  { key: 'cards', t: '点赞卡', d: '写一张给同事', i: 'card' },
  { key: 'care', t: '关怀中心', d: '年陈与加班关怀', i: 'care' },
  { key: 'clubs', t: '活动与俱乐部', d: '报名进行中', i: 'club' },
  { key: 'game', t: '新人闯关', d: '6 关，5 分钟', i: 'game' },
];

export const CARE_TIERS = [
  { key: 'sprout', name: '新芽', years: '1—2 年', color: '#5C7387' },
  { key: 'growth', name: '成长', years: '3—4 年', color: '#A8542F' },
  { key: 'companion', name: '同行', years: '5—9 年', color: '#4F6247' },
  { key: 'decade', name: '十年', years: '10 年以上', color: '#8A5A2B' },
] as const;

export const REVIEW_TAB_DEFS = [
  { key: 'pending', label: '待审核' },
  { key: 'rejected', label: '已驳回' },
  { key: 'approved', label: '已发布' },
  { key: 'draft', label: '草稿箱' },
] as const;

export type ReviewTabKey = (typeof REVIEW_TAB_DEFS)[number]['key'];

export const BOARD_LABEL_MAP: Record<string, string> = {
  chat: '闲聊',
  help: '求助',
  share: '分享',
  carpool: '拼车',
  activity: '活动',
  news: '新闻',
  qa: '问答',
  kbar: 'K 吧',
};

export function boardLabel(board: string | null | undefined): string {
  if (!board) return '未分类';
  return BOARD_LABEL_MAP[board] ?? board;
}

export function targetTypeLabel(type: string): string {
  switch (type) {
    case 'forum_post':
      return '论坛帖子';
    case 'qa_question':
      return '问答';
    case 'kbar_post':
      return 'K 吧动态';
    case 'kbar_apply':
      return '开吧申请';
    case 'news':
      return '新闻';
    default:
      return type;
  }
}

/** 内容详情/编辑路由（原型：帖子/问答/K 吧）。 */
export function contentLink(item: { targetType: string; targetId: string }): string {
  if (item.targetType === 'qa_question') return `/qa/${item.targetId}`;
  if (item.targetType === 'kbar_apply') return '/kbars';
  if (item.targetType === 'kbar_post') return `/kbars/${item.targetId}`;
  return `/forum/${item.targetId}`;
}

export function contentEditLink(item: { targetType: string; targetId: string }): string {
  if (item.targetType === 'qa_question') return `/qa/${item.targetId}/edit`;
  if (item.targetType === 'kbar_post') return `/kbars/${item.targetId}/edit`;
  return `/forum/${item.targetId}/edit`;
}

const AUDIT_ACTION_LABELS: Record<string, string> = {
  'admin.review.passed': '审核通过',
  'admin.review.rejected': '审核驳回',
  'admin.setting.updated': '修改配置',
  'admin.role.changed': '调整角色',
  'admin.member.disabled': '停用成员',
  'admin.member.enabled': '启用成员',
  'admin.audit.exported': '导出日志',
  'admin.setting.rolled_back': '回滚配置',
  'admin.setting.published': '发布配置',
  'honor.candidate.added': '添加候选人',
  'honor.candidate.removed': '移除候选人',
  'honor.candidate.withdrawn': '移除候选人',
  'honor.period.created': '新建评选',
  'honor.period.updated': '修改评选',
  'honor.period.opened': '开放投票',
  'honor.period.closed': '结束投票',
  'honor.result.published': '公布结果',
  'honor.result.rolled_back': '回滚结果',
  'honor.vote.cast': '参与投票',
  'honor.vote.revoked': '撤销投票',
  'forum.post.updated': '编辑帖子',
  'forum.post.deleted': '删除帖子',
  'forum.post.pinned': '置顶帖子',
  'forum.comment.deleted': '删除评论',
  'care.config.updated': '修改关怀配置',
  'care.package.updated': '修改关怀包',
  'care.package.claimed': '领取关怀包',
  'care.coffee.sent': '送出咖啡券',
  'care.wish.created': '发表祝福',
  'care.wish.deleted': '删除祝福',
  'news.published': '发布新闻',
  'news.updated': '修改新闻',
  'news.deleted': '删除新闻',
  'qa.question.deleted': '删除提问',
  'qa.answer.deleted': '删除回答',
};

export function auditActionLabel(action: string): string {
  return AUDIT_ACTION_LABELS[action] ?? action;
}

/** 原型日志时间：`YYYY-MM-DD HH:mm`（本地时区）。 */
export function formatLogTime(value?: string | null): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  const hh = `${date.getHours()}`.padStart(2, '0');
  const mm = `${date.getMinutes()}`.padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}`;
}

/** 截止时间派生文案：`M 月 D 日截止`。 */
export function deadlineText(deadline?: string | null): string {
  if (!deadline) return '';
  const date = new Date(deadline);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日截止`;
}

export function errorText(value: unknown, fallback: string): string {
  if (value && typeof value === 'object' && 'message' in value) {
    const message = (value as { message?: unknown }).message;
    if (typeof message === 'string' && message.trim()) return message;
  }
  return fallback;
}

export function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

export function boolFrom(source: unknown, key: string, fallback: boolean): boolean {
  const record = asRecord(source);
  return record && typeof record[key] === 'boolean' ? (record[key] as boolean) : fallback;
}

export function numFrom(source: unknown, key: string, fallback: number): number {
  const record = asRecord(source);
  if (!record || typeof record[key] !== 'number') return fallback;
  const value = record[key] as number;
  return Number.isFinite(value) ? value : fallback;
}

export function strFrom(source: unknown, key: string, fallback: string): string {
  const record = asRecord(source);
  return record && typeof record[key] === 'string' ? (record[key] as string) : fallback;
}

export function strOrNull(source: unknown, key: string): string | null {
  const record = asRecord(source);
  return record && typeof record[key] === 'string' ? (record[key] as string) : null;
}

export function stringList(source: unknown, key: string): string[] {
  const record = asRecord(source);
  const value = record?.[key];
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

/** 根据 before/after 生成简短变更说明（用于日志行内 note）。 */
export function deltaNote(before: unknown, after: unknown): string {
  const b = asRecord(before);
  const a = asRecord(after);
  if (!a || 'value' in a || 'version' in a) return '';
  const base = b ?? {};
  const keys = new Set([...Object.keys(base), ...Object.keys(a)]);
  const fmt = (value: unknown): string =>
    typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
      ? String(value)
      : '…';
  const parts: string[] = [];
  for (const key of keys) {
    if (JSON.stringify(base[key]) === JSON.stringify(a[key])) continue;
    parts.push(`${key}: ${fmt(base[key])} → ${fmt(a[key])}`);
    if (parts.length >= 2) break;
  }
  return parts.join('；');
}
