import { api } from '@/api/client';
import type { Paginated } from '@bd/shared';

export const CARD_BOXES = ['received', 'sent', 'all', 'pending'] as const;
export const CARD_TAGS = [
  'professional',
  'innovation',
  'customer',
  'collaboration',
  'continuous_improvement',
  'sharing',
] as const;
export const REDEEM_PLACES = ['self', 'front_desk', 'coffee_bar'] as const;

export type CardBox = (typeof CARD_BOXES)[number];
export type CardTag = (typeof CARD_TAGS)[number];
export type CardStatus = 'issued' | 'redeemed' | 'expired';
export type RedeemChannel = 'self' | 'counter';
export type RedeemPlace = (typeof REDEEM_PLACES)[number];

export const TAG_LABELS: Record<CardTag, string> = {
  professional: '专业',
  innovation: '创新',
  customer: '客户',
  collaboration: '协同',
  continuous_improvement: '持续改善',
  sharing: '乐于分享',
};

export const PLACE_LABELS: Record<RedeemPlace, string> = {
  self: '自助',
  front_desk: '前台',
  coffee_bar: '咖啡吧',
};

export function tagLabel(tag: CardTag | null | undefined): string {
  return tag ? TAG_LABELS[tag] ?? tag : '';
}

export interface CardTheme {
  id: string;
  code: string;
  name: string;
  color: string;
  deep: string;
  frontKey?: string | null;
  frontUrl: string | null;
  slogan: string | null;
  en: string | null;
  sort: number;
}

export interface CardUser {
  id: string;
  name: string;
  dept: string;
  avatarUrl: string | null;
}

export interface Card {
  id: string;
  theme: CardTheme | null;
  from: CardUser;
  to: CardUser;
  tag: CardTag | null;
  message: string;
  code: string;
  status: CardStatus;
  createdAt: string;
  expiresAt: string | null;
  redeemedAt: string | null;
  redeemedBy: CardUser | null;
  canRedeem: boolean;
  isRecipient: boolean;
}

export interface CardRedemption {
  id: string;
  cardId: string;
  operator: CardUser;
  place: RedeemPlace;
  channel?: RedeemChannel;
  createdAt: string;
}

export interface CardDetail extends Card {
  redemption: CardRedemption | null;
  viewerRole: 'admin' | 'recipient' | 'sender';
}

export interface CardStats {
  sentThisMonth: number;
  receivedTotal: number;
  pendingRedeem: number;
  redeemedTotal: number;
}

export interface TopRecipient {
  user: CardUser;
  receivedCount: number;
}

export interface CardListResponse extends Paginated<Card> {
  stats?: CardStats;
  topRecipients?: TopRecipient[];
}

export interface ThemeListResponse {
  items: CardTheme[];
  total: number;
}

export interface RecipientListResponse {
  items: CardUser[];
  nextCursor: string | null;
}

export type VerifyReason = 'ok' | 'not_found' | 'already_redeemed' | 'expired' | 'self_not_allowed';

export interface CardVerification {
  valid: boolean;
  reason: VerifyReason;
  card: {
    id: string;
    themeName: string | null;
    toName: string;
    toDept: string;
    tag: CardTag | null;
    status: CardStatus;
    expiresAt: string | null;
    redeemedAt: string | null;
    redeemedPlace: RedeemPlace | null;
  } | null;
}

export interface RedeemResult {
  card: Card;
  redemption: CardRedemption;
}

export interface CreateCardInput {
  themeId: string;
  toUserId: string;
  message: string;
  tag: CardTag;
}

export interface RedeemCardInput {
  channel?: RedeemChannel;
  place?: RedeemPlace;
  code?: string;
}

function idempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `card-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

export function listCards(params: {
  box?: CardBox;
  cursor?: string;
  limit?: number;
}): Promise<CardListResponse> {
  return api<CardListResponse>('/cards', {
    query: { box: params.box, cursor: params.cursor, limit: params.limit },
  });
}

export function getCard(id: string): Promise<CardDetail> {
  return api<CardDetail>(`/cards/${id}`);
}

export function listThemes(): Promise<ThemeListResponse> {
  return api<ThemeListResponse>('/cards/themes');
}

export function searchRecipients(q: string, limit = 20): Promise<RecipientListResponse> {
  return api<RecipientListResponse>('/cards/recipients', { query: { q, limit } });
}

export function issueCard(input: CreateCardInput): Promise<Card> {
  return api<Card>('/cards', {
    method: 'POST',
    body: input,
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}

export function verifyCard(code: string): Promise<CardVerification> {
  return api<CardVerification>('/cards/verify', { method: 'POST', body: { code } });
}

export function redeemCard(id: string, input: RedeemCardInput = {}): Promise<RedeemResult> {
  return api<RedeemResult>(`/cards/${id}/redeem`, {
    method: 'POST',
    body: { channel: 'self', ...input },
    headers: { 'Idempotency-Key': idempotencyKey() },
  });
}
