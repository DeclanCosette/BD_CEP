/** 类型展示元数据与筛选分组（doc 19 §2.2 / §7.1 / 附录 B）。 */

export type ChipTone = 'default' | 'accent' | 'olive' | 'gold' | 'bad';

export interface NotificationTypeMeta {
  label: string;
  icon: string;
  tone: ChipTone;
  group: string;
}

export const NOTIFICATION_TYPE_META: Record<string, NotificationTypeMeta> = {
  'review.passed': { label: '审核通过', icon: 'check', tone: 'gold', group: 'review' },
  'review.rejected': { label: '审核驳回', icon: 'flag', tone: 'gold', group: 'review' },
  'forum.comment': { label: '评论', icon: 'message', tone: 'olive', group: 'comment' },
  'forum.mention': { label: '@提醒', icon: 'message', tone: 'olive', group: 'comment' },
  'qa.answer': { label: '新回答', icon: 'qa', tone: 'olive', group: 'qa' },
  'qa.mention': { label: '@提醒', icon: 'qa', tone: 'olive', group: 'qa' },
  'qa.accepted': { label: '回答被采纳', icon: 'trophy', tone: 'gold', group: 'qa' },
  'card.received': { label: '点赞卡', icon: 'card', tone: 'accent', group: 'card' },
  'card.redeemed': { label: '卡片兑换', icon: 'card', tone: 'accent', group: 'card' },
  'activity.waitlist': { label: '候补转正', icon: 'club', tone: 'accent', group: 'activity' },
  'activity.cancelled': { label: '活动取消', icon: 'club', tone: 'accent', group: 'activity' },
  'activity.deadline': { label: '报名截止', icon: 'club', tone: 'accent', group: 'activity' },
  'care.anniversary': { label: '入司纪念', icon: 'care', tone: 'olive', group: 'care' },
  'care.package': { label: '关怀包', icon: 'gift', tone: 'olive', group: 'care' },
  'care.coffee': { label: '咖啡券', icon: 'coffee', tone: 'olive', group: 'care' },
  'honor.result': { label: '荣誉榜', icon: 'honor', tone: 'gold', group: 'honor' },
  'docs.updated': { label: '知识库', icon: 'docs', tone: 'olive', group: 'docs' },
  'system.notice': { label: '系统公告', icon: 'bell', tone: 'default', group: 'system' },
};

export interface NotificationTypeGroup {
  key: string;
  label: string;
  types: string[];
}

export const NOTIFICATION_TYPE_GROUPS: NotificationTypeGroup[] = [
  { key: 'review', label: '审核', types: ['review.passed', 'review.rejected'] },
  { key: 'comment', label: '评论', types: ['forum.comment', 'forum.mention'] },
  { key: 'qa', label: '问答', types: ['qa.answer', 'qa.mention', 'qa.accepted'] },
  { key: 'card', label: '卡片', types: ['card.received', 'card.redeemed'] },
  {
    key: 'activity',
    label: '活动',
    types: ['activity.waitlist', 'activity.cancelled', 'activity.deadline'],
  },
  { key: 'care', label: '关怀', types: ['care.anniversary', 'care.package', 'care.coffee'] },
  { key: 'honor', label: '荣誉', types: ['honor.result'] },
  { key: 'docs', label: '知识库', types: ['docs.updated'] },
  { key: 'system', label: '系统', types: ['system.notice'] },
];

export function metaFor(type: string): NotificationTypeMeta {
  return NOTIFICATION_TYPE_META[type] ?? { label: '通知', icon: 'bell', tone: 'default', group: 'system' };
}
