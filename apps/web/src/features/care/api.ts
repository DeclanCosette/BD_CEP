import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export type CareTierCode = 'sprout' | 'growth' | 'peer' | 'decade';
export type CarePackageState = 'locked' | 'available' | 'claimed' | 'expired' | 'unavailable';
export type CarePackageType = 'dinner' | 'taxi' | 'night_snack';
export type CareCardKind = 'birthday' | 'anniversary';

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
  hireYear?: number;
  hireDate?: string | null;
  years: number;
  tier: CareTier;
  eventId?: string;
}

export interface CareHero extends CarePerson {
  position: string;
  quote: string;
  coffeeRemaining: number;
  canSendCoffee: boolean;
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
  };
  packages: CarePackagesResponse;
  sidebar: {
    month: number;
    monthAnniversaries: CarePerson[];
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

export interface CareCard {
  id: string;
  kind: CareCardKind;
  title: string;
  displayName: string;
  avatarUrl?: string | null;
  date: string;
  daysUntil?: number;
  message?: string;
}

export interface CareCardsResponse {
  items: CareCard[];
}

export interface CarePackageDetail extends CarePackageItem {
  icon?: string;
  description?: string;
  active?: boolean;
  sort?: number;
}

export interface CareAdminPackage {
  id: string;
  name: string;
  type: CarePackageType;
  value: string;
  timeWindow: CareTimeWindow;
  icon: string | null;
  description: string | null;
  active: boolean;
  sort: number;
  createdAt?: string;
  updatedAt?: string;
  etag: string;
}

export interface CarePackageInput {
  id: string;
  name: string;
  type: CarePackageType;
  value: string;
  timeWindow: CareTimeWindow;
  icon?: string;
  description?: string;
  active?: boolean;
  sort?: number;
}

export type CarePackagePatch = Partial<Omit<CarePackageInput, 'id' | 'type'>>;

export interface AdminCareClaim {
  id: string;
  userId: string;
  displayName: string;
  packageId: string;
  packageName: string;
  date: string;
  claimedAt: string;
  attendanceVerified: boolean;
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

/** 今日关怀卡：生日与入职纪念。 */
export function getCareCards(): Promise<CareCardsResponse> {
  return api<CareCardsResponse>('/care/cards');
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

/** 单个关怀包详情。 */
export function getCarePackage(id: string): Promise<CarePackageDetail> {
  return api<CarePackageDetail>(`/care/packages/${encodeURIComponent(id)}`);
}

/** 领取当日关怀包。 */
export function claimCarePackage(id: string, date: string): Promise<CareClaim> {
  return api<CareClaim>(`/care/packages/${encodeURIComponent(id)}/claim`, {
    method: 'POST',
    body: { date },
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

/** 我的领取记录。 */
export function listMyClaims(params: { cursor?: string; limit?: number } = {}): Promise<Paginated<CareClaim>> {
  return api<Paginated<CareClaim>>('/care/claims', {
    query: { cursor: params.cursor, limit: params.limit ?? 20 },
  });
}

/** 管理端：关怀包列表。 */
export function adminListCarePackages(): Promise<Paginated<CareAdminPackage>> {
  return api<Paginated<CareAdminPackage>>('/admin/care/packages', { query: { limit: 100 } });
}

/** 管理端：新建关怀包。 */
export function adminCreateCarePackage(input: CarePackageInput): Promise<CareAdminPackage> {
  return api<CareAdminPackage>('/admin/care/packages', {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

/** 管理端：更新关怀包（ETag 乐观锁）。 */
export function adminUpdateCarePackage(
  id: string,
  patch: CarePackagePatch,
  etag: string,
): Promise<CareAdminPackage> {
  return api<CareAdminPackage>(`/admin/care/packages/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body: patch,
    headers: { 'Idempotency-Key': idempotencyKey(), 'If-Match': etag },
  });
}
