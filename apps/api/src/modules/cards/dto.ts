import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export const CARD_BOXES = ['received', 'sent', 'all', 'pending'] as const;
export const CARD_TAGS = [
  'professional',
  'innovation',
  'customer',
  'collaboration',
  'continuous_improvement',
  'sharing',
] as const;
export const REDEEM_CHANNELS = ['self', 'counter'] as const;
export const REDEEM_PLACES = ['self', 'front_desk', 'coffee_bar'] as const;
export const CARD_STATUSES = ['issued', 'redeemed', 'expired'] as const;

export type CardBox = (typeof CARD_BOXES)[number];
export type CardTag = (typeof CARD_TAGS)[number];
export type RedeemChannel = (typeof REDEEM_CHANNELS)[number];
export type RedeemPlace = (typeof REDEEM_PLACES)[number];

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

export class CardListQueryDto {
  @IsOptional()
  @IsIn(CARD_BOXES)
  box?: CardBox;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateCardDto {
  @IsUUID()
  themeId!: string;

  @IsUUID()
  toUserId!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 120)
  message!: string;

  @IsIn(CARD_TAGS)
  tag!: CardTag;
}

export class RecipientsQueryDto {
  @Transform(trim)
  @IsString()
  @Length(1, 20)
  q!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

export class RedeemCardDto {
  @IsOptional()
  @IsIn(REDEEM_CHANNELS)
  channel?: RedeemChannel;

  @IsOptional()
  @IsIn(REDEEM_PLACES)
  place?: RedeemPlace;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(16)
  code?: string;
}

export class VerifyCardDto {
  @Transform(trim)
  @IsString()
  @Length(6, 16)
  code!: string;
}

export class AdminCardListQueryDto {
  @IsOptional()
  @IsIn(['all', ...CARD_STATUSES])
  status?: 'all' | 'issued' | 'redeemed' | 'expired';

  @IsOptional()
  @IsUUID()
  themeId?: string;

  @IsOptional()
  @IsUUID()
  fromUserId?: string;

  @IsOptional()
  @IsUUID()
  toUserId?: string;

  @IsOptional()
  @Matches(DATE_ONLY)
  from?: string;

  @IsOptional()
  @Matches(DATE_ONLY)
  to?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  q?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ExpireCardsDto {
  @Transform(trim)
  @IsString()
  @Length(5, 100)
  reason!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsUUID(undefined, { each: true })
  cardIds?: string[];
}

export class UpdateCardThemeDto {
  /** code 不可改；出现即返回 CARD_THEME_CODE_IMMUTABLE。 */
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 10)
  name?: string;

  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  color?: string;

  @IsOptional()
  @Matches(/^#[0-9A-Fa-f]{6}$/)
  deep?: string;

  @IsOptional()
  @IsString()
  @MaxLength(255)
  frontKey?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  slogan?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  en?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sort?: number;
}
