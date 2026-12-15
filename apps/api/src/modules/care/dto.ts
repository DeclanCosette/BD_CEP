import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const HHMM_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
const PACKAGE_ID_RE = /^[a-z0-9_]{3,32}$/;

const WALL_TIERS = ['all', '1', '3', '5', '10'] as const;
const TIER_CODES = ['sprout', 'growth', 'peer', 'decade'] as const;
const PACKAGE_TYPES = ['dinner', 'taxi', 'night_snack'] as const;

export class CareOverviewQueryDto {
  @IsOptional()
  @IsIn(WALL_TIERS)
  tier?: (typeof WALL_TIERS)[number];

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AnniversaryDetailQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PackageBoardQueryDto {
  /** 仅允许 Asia/Shanghai 今天；其他值由 Service 返回 422。 */
  @IsOptional()
  @Matches(DATE_RE)
  date?: string;
}

export class CreateWishDto {
  @Transform(trim)
  @IsString()
  @Length(1, 100)
  text!: string;
}

export class SendCoffeeDto {
  @IsString()
  @Length(1, 64)
  toUserId!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(30)
  message?: string;
}

export class ClaimPackageDto {
  @Matches(DATE_RE)
  date!: string;
}

export class PopupSeenDto {
  @IsOptional()
  @IsString()
  @MaxLength(40)
  seenAt?: string;
}

export class AdminAnniversaryQueryDto {
  @IsOptional()
  @Matches(MONTH_RE)
  month?: string;

  @IsOptional()
  @IsIn(TIER_CODES)
  tier?: (typeof TIER_CODES)[number];

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AdminClaimQueryDto {
  @Matches(DATE_RE)
  dateFrom!: string;

  @Matches(DATE_RE)
  dateTo!: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  packageId?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class TimeWindowDto {
  @Matches(HHMM_RE)
  start!: string;

  @Matches(HHMM_RE)
  end!: string;
}

export class CreateCarePackageDto {
  @Matches(PACKAGE_ID_RE)
  id!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 40)
  name!: string;

  @IsIn(PACKAGE_TYPES)
  type!: (typeof PACKAGE_TYPES)[number];

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(40)
  value?: string;

  @ValidateNested()
  @Type(() => TimeWindowDto)
  timeWindow!: TimeWindowDto;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  icon?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sort?: number;
}

export class UpdateCarePackageDto {
  /** 类型创建后不可改；传入不同值由 Service 返回 422。 */
  @IsOptional()
  @IsIn(PACKAGE_TYPES)
  type?: (typeof PACKAGE_TYPES)[number];

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 40)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(40)
  value?: string;

  @IsOptional()
  @ValidateNested()
  @Type(() => TimeWindowDto)
  timeWindow?: TimeWindowDto;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(64)
  icon?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(999)
  sort?: number;
}

export class UpdateCareConfigDto {
  @IsOptional()
  @IsBoolean()
  anniversaryPopupEnabled?: boolean;

  @IsOptional()
  @IsBoolean()
  wishWallReadOnly?: boolean;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200)
  coffeeCapPerEvent?: number;

  @IsOptional()
  @IsBoolean()
  overtimeCareEnabled?: boolean;
}
