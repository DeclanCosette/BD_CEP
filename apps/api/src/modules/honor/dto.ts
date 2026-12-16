import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toBool = ({ value }: { value: unknown }): unknown => {
  if (value === true || value === 'true' || value === '1') return true;
  if (value === false || value === 'false' || value === '0') return false;
  return value;
};

export class PeriodListQueryDto {
  @IsOptional()
  @IsIn(['all', 'open', 'closed', 'published'])
  status?: 'all' | 'open' | 'closed' | 'published';

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  includeDraft?: boolean;
}

export class VoteDto {
  @IsOptional()
  @IsIn(['web', 'wecom'])
  source?: 'web' | 'wecom';
}

export class CreatePeriodDto {
  @Transform(trim)
  @IsString()
  @Matches(/^[a-z0-9_]{3,32}$/, { message: 'code 仅允许 3—32 位小写字母/数字/下划线' })
  code!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 16)
  label!: string;

  @Transform(trim)
  @IsString()
  @Length(2, 24)
  title!: string;

  /** SCHEMA_GAPS: honor_periods.description 不存在，暂不持久化。 */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  rules?: string;

  @IsISO8601()
  deadline!: string;
}

export class UpdatePeriodDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 16)
  label?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 24)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  rules?: string;

  @IsOptional()
  @IsISO8601()
  deadline?: string;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  confirm?: boolean;
}

export class OpenPeriodDto {
  @IsBoolean()
  confirm!: boolean;
}

export class ClosePeriodDto {
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  reason!: string;

  @IsBoolean()
  confirm!: boolean;
}

export class RollbackPeriodDto {
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  reason!: string;

  @IsBoolean()
  confirm!: boolean;
}

export class PublishWinnerDto {
  @IsUUID()
  userId!: string;

  @IsInt()
  @Min(1)
  @Max(6)
  rank!: number;

  @Transform(trim)
  @IsString()
  @Length(2, 12)
  award!: string;

  @Transform(trim)
  @IsString()
  @Length(5, 60)
  quote!: string;

  @Transform(trim)
  @IsString()
  @Length(20, 300)
  story!: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(4)
  @IsString({ each: true })
  @Length(2, 8, { each: true })
  tags!: string[];
}

export class PublishPeriodDto {
  @IsBoolean()
  confirm!: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  note?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @ValidateNested({ each: true })
  @Type(() => PublishWinnerDto)
  winners!: PublishWinnerDto[];
}

export class AddCandidateDto {
  @IsUUID()
  userId!: string;

  @Transform(trim)
  @IsString()
  @Length(10, 120)
  reason!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  baseVotes?: number;

  /** SCHEMA_GAPS: honor_candidates.nomination_dept_id 不存在，暂不持久化。 */
  @IsOptional()
  @IsUUID()
  nominationDeptId?: string;
}

export class MemberSearchQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  q?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class WithdrawCandidateDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  reason?: string;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  confirm?: boolean;
}
