import type { PointsRule } from './api';

export interface PointsRuleRow {
  action: string;
  points: string;
}

export type RankingRuleRow = PointsRuleRow;

type HonorRuleKey =
  | 'post'
  | 'comment'
  | 'answer'
  | 'accepted'
  | 'question'
  | 'card'
  | 'activity'
  | 'poll'
  | 'game';

const HONOR_RULE_ORDER: HonorRuleKey[] = [
  'post',
  'comment',
  'answer',
  'accepted',
  'question',
  'card',
  'activity',
  'poll',
  'game',
];

const HONOR_RULE_LABELS: Record<HonorRuleKey, string> = {
  post: '发帖',
  comment: '评论',
  answer: '回答',
  accepted: '回答被采纳',
  question: '提问',
  card: '送出 / 收到点赞卡',
  activity: '报名并参加活动',
  poll: '投票',
  game: '完成新人闯关',
};

const HONOR_RULE_DEFAULT_POINTS: Record<HonorRuleKey, string> = {
  post: '+5',
  comment: '+2',
  answer: '+3',
  accepted: '+10',
  question: '+2',
  card: '+2',
  activity: '+3',
  poll: '+1',
  game: '答对题数 ×5',
};

function recognizeHonorRuleKey(action: string): HonorRuleKey | null {
  if (action.includes('手工调整')) return null;
  if (action.includes('回答被采纳')) return 'accepted';
  if (action.includes('发帖')) return 'post';
  if (action.includes('评论')) return 'comment';
  if (action.includes('提问')) return 'question';
  if (action.includes('点赞卡')) return 'card';
  if (action.includes('活动') || action.includes('报名')) return 'activity';
  if (action.includes('投票')) return 'poll';
  if (action.includes('闯关')) return 'game';
  if (action.includes('回答')) return 'answer';
  return null;
}

/**
 * `/honor` 的 `pointsRules` 按文档应直接返回 9 组（送/收卡已合并）。
 * 若接口仍按平铺规则返回（含手工调整、送/收卡两行），前端兜底合并，
 * 并按「发帖 → 评论 → 回答 → 回答被采纳 → 提问 → 送/收卡 → 活动 → 投票 → 闯关」展示。
 */
export function toHonorRuleRows(rules: PointsRuleRow[]): RankingRuleRow[] {
  const splitCards = rules.some(
    (rule) => rule.action.includes('送出点赞卡') || rule.action.includes('收到点赞卡'),
  );
  const hasManual = rules.some((rule) => rule.action.includes('手工调整'));
  const orderMatches = rules.every(
    (rule, index) => recognizeHonorRuleKey(rule.action) === HONOR_RULE_ORDER[index],
  );

  if (rules.length === 9 && !splitCards && !hasManual && orderMatches) {
    return rules.map((rule) => ({ ...rule }));
  }

  const byKey = new Map<HonorRuleKey, PointsRuleRow>();
  for (const rule of rules) {
    const key = recognizeHonorRuleKey(rule.action);
    if (!key || byKey.has(key)) continue;
    byKey.set(key, rule);
  }

  return HONOR_RULE_ORDER.flatMap((key) => {
    const rule = byKey.get(key);
    if (!rule) return [];
    return [{
      action: HONOR_RULE_LABELS[key],
      points: key === 'game'
        ? HONOR_RULE_DEFAULT_POINTS[key]
        : rule.points || HONOR_RULE_DEFAULT_POINTS[key],
    }];
  });
}

/** 规则卡展示顺序（9 组）：送/收点赞卡合并为一行。 */
const DISPLAY_ORDER = [
  'forum_post_published',
  'forum_comment_created',
  'qa_answer',
  'qa_answer_accepted',
  'qa_question_created',
  'card_sent',
  'card_received',
  'activity_attended',
  'poll_vote_cast',
  'game_completed',
];

const ORDER_INDEX = new Map(DISPLAY_ORDER.map((eventType, index) => [eventType, index]));

/**
 * `/points/me.rules` 为平铺规则（eventType 升序，含送/收卡两行）。
 * 页面规则卡固定 9 组并按业务口径排序，送礼/收礼合并、去掉手工调整。
 */
export function toPointsRuleRows(rules: PointsRule[]): PointsRuleRow[] {
  const usable = rules
    .filter((rule) => rule.eventType !== 'manual_adjustment')
    .slice()
    .sort(
      (a, b) =>
        (ORDER_INDEX.get(a.eventType) ?? Number.MAX_SAFE_INTEGER) -
        (ORDER_INDEX.get(b.eventType) ?? Number.MAX_SAFE_INTEGER),
    );

  const cardSent = usable.find((rule) => rule.eventType === 'card_sent');
  const cardReceived = usable.find((rule) => rule.eventType === 'card_received');
  const cardPoints = cardSent?.points ?? cardReceived?.points;

  const rows: PointsRuleRow[] = [];
  let cardAdded = false;

  for (const rule of usable) {
    if (rule.eventType === 'card_sent' || rule.eventType === 'card_received') {
      if (cardAdded) continue;
      cardAdded = true;
      rows.push({
        action: '送出 / 收到点赞卡',
        points: cardPoints === undefined ? '+2' : `+${cardPoints}`,
      });
      continue;
    }

    if (rule.eventType === 'activity_attended') {
      rows.push({ action: '报名并参加活动', points: `+${rule.points}` });
      continue;
    }

    if (rule.eventType === 'game_completed') {
      rows.push({ action: '完成新人闯关', points: '答对题数 ×5' });
      continue;
    }

    rows.push({ action: rule.label, points: `+${rule.points}` });
  }

  return rows;
}
