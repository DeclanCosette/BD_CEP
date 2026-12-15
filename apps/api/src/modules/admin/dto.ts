import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export const MEMBER_ROLE_FILTERS = ['all', 'employee', 'reviewer', 'admin', 'ceo'] as const;
export const MEMBER_STATUS_FILTERS = ['active', 'disabled', 'all'] as const;
export const ASSIGNABLE_ROLES = ['employee', 'reviewer', 'admin'] as const;
export const MEMBER_STATUSES = ['active', 'disabled'] as const;
export const METRICS_RANGES = ['7d'] as const;

export class MetricsQueryDto {
  @IsOptional()
  @IsIn([...METRICS_RANGES])
  range?: (typeof METRICS_RANGES)[number];
}

export class SettingQueryDto {
  @IsString()
  @Length(1, 64)
  key!: string;
}

export class UpdateSettingDto {
  /** 乐观锁：不传则不校验；传入必须等于当前已发布版本。 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  baseVersion?: number;

  @IsOptional()
  @IsString()
  @Length(4, 80)
  changeSummary?: string;

  @IsDefined()
  value!: unknown;
}

export class MemberListQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  q?: string;

  @IsOptional()
  @IsUUID()
  deptId?: string;

  @IsOptional()
  @IsIn([...MEMBER_ROLE_FILTERS])
  role?: (typeof MEMBER_ROLE_FILTERS)[number];

  @IsOptional()
  @IsIn([...MEMBER_STATUS_FILTERS])
  status?: (typeof MEMBER_STATUS_FILTERS)[number];

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ChangeRoleDto {
  @IsIn([...ASSIGNABLE_ROLES])
  role!: (typeof ASSIGNABLE_ROLES)[number];

  @IsString()
  @Length(5, 100)
  reason!: string;

  @IsBoolean()
  confirm!: boolean;

  /** v1.1 预留；v1.0 忽略。 */
  @IsOptional()
  @IsUUID()
  approvalId?: string | null;
}

export class ChangeMemberStatusDto {
  @IsIn([...MEMBER_STATUSES])
  status!: (typeof MEMBER_STATUSES)[number];

  @IsString()
  @Length(5, 100)
  reason!: string;

  @IsBoolean()
  confirm!: boolean;
}

export class AuditLogQueryDto {
  @IsOptional()
  @IsUUID()
  actorId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  action?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  targetType?: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  targetId?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
