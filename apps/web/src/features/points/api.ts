import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type PointsPeriod = 'day' | 'week' | 'month' | 'all';
export type PointsDirection = 'all' | 'earn' | 'adjust';

export interface PointsLedgerEntry {
  id: string;
  eventType: string;
  label: string;
  points: number;
  source: string;
  createdAt: string;
}

export interface PointsRule {
  eventType: string;
  label: string;
  points: number;
  dailyCap: number;
  active: boolean;
  updatedAt: string;
}

export interface PointsRankSummary {
  personal: number;
  total: number;
  windowDays: number;
}

export interface PointsMe {
  userId: string;
  name: string;
  balance: number;
  windowDays: number;
  windowPoints: number;
  todayPoints: number;
  dailyCap: number;
  todayRemaining: number;
  rank: PointsRankSummary;
  recent: PointsLedgerEntry[];
  rules: PointsRule[];
  asOf: string;
}

export interface PointsRankingEntry {
  rank: number;
  userId: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
  points: number;
  isMe: boolean;
}

export interface PointsDeptRankingEntry {
  rank: number;
  deptId: string;
  dept: string;
  headcount: number;
  totalPoints: number;
  avgPoints: number;
}

export interface PointsMyRank {
  /** 未进入个人榜且服务端无法定位名次时为 null。 */
  rank: number | null;
  points: number;
  total: number;
}

export interface PointsRanking {
  windowDays: number;
  asOf: string;
  privacyThreshold: number;
  personal: PointsRankingEntry[];
  departments: PointsDeptRankingEntry[];
  myRank: PointsMyRank | null;
  pointsRules: Array<{ action: string; points: string }>;
}

export interface PointsLedgerQuery {
  direction?: PointsDirection;
  eventType?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}

export type PointsLedgerPage = Paginated<PointsLedgerEntry>;

/** 本人积分概览：余额、近 90 天、今日额度、我的排名、规则摘要。 */
export function getMyPoints(): Promise<PointsMe> {
  return api<PointsMe>('/points/me');
}

/** 本人积分流水，游标分页。 */
export function getMyLedger(params: PointsLedgerQuery = {}): Promise<PointsLedgerPage> {
  return api<PointsLedgerPage>('/points/ledger', {
    query: {
      direction: params.direction,
      eventType: params.eventType,
      from: params.from,
      to: params.to,
      cursor: params.cursor,
      limit: params.limit,
    },
  });
}

/** 活跃排行：窗口固定近 90 天（20 模块口径，不接受其他窗口）。 */
export function getLeaderboard(window = 90): Promise<PointsRanking> {
  return api<PointsRanking>('/points/ranking', { query: { window } });
}

/** 规则说明：从 /points/me 内嵌的规则读取，普通员工无需管理端权限。 */
export function getPointsRules(): Promise<PointsRule[]> {
  return getMyPoints().then((me) => me.rules);
}
