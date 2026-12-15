import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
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
  NotEquals,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toBool = ({ value }: { value: unknown }): unknown => {
  if (value === 'true' || value === '1' || value === 1) return true;
  if (value === 'false' || value === '0' || value === 0) return false;
  return value;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export class LedgerQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @IsIn(['all', 'earn', 'adjust'])
  direction?: 'all' | 'earn' | 'adjust';

  @IsOptional()
  @IsString()
  @MaxLength(64)
  eventType?: string;

  @IsOptional()
  @IsString()
  @Matches(DATE_RE, { message: 'from 必须为 YYYY-MM-DD' })
  from?: string;

  @IsOptional()
  @IsString()
  @Matches(DATE_RE, { message: 'to 必须为 YYYY-MM-DD' })
  to?: string;
}

export class AdminLedgerQueryDto extends LedgerQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(64)
  userId?: string;
}

export class RankingQueryDto {
  @IsOptional()
  @IsInt()
  @IsIn([90])
  window?: number;
}

export class AdminRankingQueryDto extends RankingQueryDto {
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeSuppressed?: boolean;
}

export class PointRuleInputDto {
  @Transform(trim)
  @IsString()
  @Length(1, 64)
  eventType!: string;

  @IsInt()
  @Min(0)
  @Max(1000)
  points!: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  dailyCap?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdatePointsRulesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ValidateNested({ each: true })
  @Type(() => PointRuleInputDto)
  rules!: PointRuleInputDto[];

  @Transform(trim)
  @IsString()
  @Length(5, 200)
  note!: string;
}

export class CreateAdjustmentDto {
  @Transform(trim)
  @IsString()
  @Length(1, 64)
  userId!: string;

  @IsInt()
  @NotEquals(0)
  @Min(-1000)
  @Max(1000)
  points!: number;

  @Transform(trim)
  @IsString()
  @Length(5, 200)
  reason!: string;
}

export class DecideAdjustmentDto {
  @IsIn(['approve', 'reject'])
  decision!: 'approve' | 'reject';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  reason?: string;
}
