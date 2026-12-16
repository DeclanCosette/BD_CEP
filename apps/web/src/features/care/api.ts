import { api } from '@/api/client';

export type CareTierCode = 'sprout' | 'growth' | 'peer' | 'decade';
export type CarePackageState = 'locked' | 'available' | 'claimed' | 'expired' | 'unavailable';
export type CarePackageType = 'dinner' | 'taxi' | 'night_snack';

export interface CareTier {
  code: CareTierCode;
  name: string;
  color: string;
  minYears: number;
  maxYears: number | null;
}

export interface CarePerson {
  userId: string;
  displayName: string;
  avatarUrl: string | null;
  department: string;
  position?: string;
  hireYear?: number | null;
  hireDate?: string | null;
  years: number;
  tier: CareTier;
  eventId?: string | null;
}

export interface CareHero extends CarePerson {
  eventId: string;
  position: string;
  hireYear: number | null;
  quote: string;
  coffeeCount: number;
  coffeeRemaining: number;
  canSendCoffee: boolean;
  sentByMe: boolean;
}

export interface CareNextAnniversary {
  date: string;
  displayName: string;
  daysUntil: number;
}

export interface CareWishAuthor {
  id: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface CareWish {
  id: string;
  eventId: string;
  author: CareWishAuthor;
  text: string;
  createdAt: string;
  canDelete: boolean;
}

export interface BirthdayWishPage {
  items: CareWish[];
  total: number;
  readOnly: boolean;
  canCreate: boolean;
}

export interface CareTimeWindow {
  start: string;
  end: string;
}

export interface CarePackageItem {
  id: string;
  name: string;
  type: CarePackageType;
  value: string;
  timeWindow: CareTimeWindow;
  icon: string | null;
  description: string | null;
  state: CarePackageState;
  availableAt: string | null;
  expiresAt: string | null;
  claimId: string | null;
  claimedAt: string | null;
  reasonCode: string | null;
  reasonText: string | null;
}

export interface CareMonthStats {
  month: number;
  dinner: number;
  taxi: number;
  nightSnack: number;
}

export interface CarePackagesResponse {
  date: string;
  attendanceAvailable: boolean;
  monthStats: CareMonthStats;
  items: CarePackageItem[];
}

export interface CareRecentClaim {
  id: string;
  packageName: string;
  claimedAt: string;
}

export interface CareOverview {
  generatedAt: string;
  viewer: {
    id: string;
    displayName: string;
    avatarUrl: string | null;
    department: string;
    hireYear: number;
  };
  hero: CareHero | null;
  nextAnniversary: CareNextAnniversary | null;
  viewerAnniversary: (CarePerson & { date: string; daysUntil?: number }) | null;
  wishes: {
    items: CareWish[];
    nextCursor: string | null;
    total: number;
    readOnly: boolean;
    canCreate: boolean;
  };
  wall: {
    active: string;
    counts: Record<string, number>;
    items: CarePerson[];
    nextCursor: string | null;
    total: number;
  };
  packages: CarePackagesResponse;
  sidebar: {
    month: number;
    monthAnniversaries: Array<CarePerson & { day: number }>;
    giftSamples: Array<{ years: number; title: string; description: string; imageUrl: string | null }>;
    recentClaims: CareRecentClaim[];
  };
  config: {
    anniversaryPopupEnabled: boolean;
    wishWallReadOnly: boolean;
    coffeeCapPerEvent: number;
    overtimeCareEnabled: boolean;
  };
}

export interface CareAnniversaryDetail {
  event: {
    id: string;
    userId: string;
    displayName: string;
    avatarUrl: string | null;
    department: string;
    position: string;
    hireDate: string | null;
    years: number;
    tier: CareTier;
    quote: string;
    date: string;
    wishCount: number;
    coffeeCount: number;
  };
  wishes: {
    items: CareWish[];
    nextCursor: string | null;
    total: number;
    readOnly: boolean;
    canCreate: boolean;
  };
  coffee: {
    remaining: number;
    sentByMe: boolean;
    cap: number;
  };
}

export interface CareClaim {
  id: string;
  packageId: string;
  packageName: string;
  date: string;
  claimedAt: string;
  value: string;
  attendanceVerified: boolean;
  state: string;
}

export interface CareOffeeResult {
  id: string;
  eventId: string;
  fromUserId: string;
  toUserId: string;
  createdAt: string;
  remaining: number;
}

export interface CareOverviewQuery {
  tier?: string;
  cursor?: string;
  limit?: number;
}

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return `care-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

/** 首屏聚合：Hero、今日祝福、年陈墙首页、关怀包与右栏。 */
export function getCareOverview(params: CareOverviewQuery = {}): Promise<CareOverview> {
  return api<CareOverview>('/care/overview', {
    query: { tier: params.tier, cursor: params.cursor, limit: params.limit },
  });
}

/** 入司日详情与祝福/咖啡状态（弹窗，游标只翻祝福列表）。 */
export function getAnniversary(
  eventId: string,
  params: { cursor?: string; limit?: number } = {},
): Promise<CareAnniversaryDetail> {
  return api<CareAnniversaryDetail>(`/care/anniversary/${encodeURIComponent(eventId)}`, {
    query: { cursor: params.cursor, limit: params.limit },
  });
}

/** 发一条入司日祝福。 */
export function createWish(eventId: string, text: string): Promise<CareWish> {
  return api<CareWish>(`/care/anniversary/${encodeURIComponent(eventId)}/wishes`, {
    method: 'POST',
    body: { text },
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

/** 给年陈主角送一杯咖啡（送出即终态，不可撤回）。 */
export function sendCoffee(eventId: string, toUserId: string): Promise<CareOffeeResult> {
  return api<CareOffeeResult>(`/care/anniversary/${encodeURIComponent(eventId)}/coffee`, {
    method: 'POST',
    body: { toUserId },
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

/** 本月寿星生日祝福列表（复用 anniversary_wishes，eventId=birthday:<userId>:<YYYY-MM>）。 */
export function listBirthdayWishes(userId: string): Promise<BirthdayWishPage> {
  return api<BirthdayWishPage>(`/care/birthday-wishes/${encodeURIComponent(userId)}`);
}

/** 发一条生日祝福。 */
export function createBirthdayWish(userId: string, text: string): Promise<CareWish> {
  return api<CareWish>(`/care/birthday-wishes/${encodeURIComponent(userId)}`, {
    method: 'POST',
    body: { text },
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

/** 删除本人祝福（年陈祝福与生日祝福共用）。 */
export function deleteCareWish(wishId: string): Promise<void> {
  return api<void>(`/care/wishes/${encodeURIComponent(wishId)}`, { method: 'DELETE' });
}

/** 当日关怀包与状态。 */
export function listCarePackages(): Promise<CarePackagesResponse> {
  return api<CarePackagesResponse>('/care/packages');
}

/** 领取当日关怀包。 */
export function claimCarePackage(id: string, date: string): Promise<CareClaim> {
  return api<CareClaim>(`/care/packages/${encodeURIComponent(id)}/claim`, {
    method: 'POST',
    body: { date },
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}
