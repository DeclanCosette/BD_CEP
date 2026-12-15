import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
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
import { APP_STATUSES } from '@bd/shared';

export const APP_MOUNT_TYPES = ['internal', 'iframe', 'external'] as const;
export const APP_SCOPE_TYPES = ['all', 'department', 'role', 'user', 'user_group'] as const;

/** 应用授权范围；兼容文档中的 grantType/grantValue 命名。 */
export class AppGrantDto {
  @IsOptional()
  @IsIn([...APP_SCOPE_TYPES])
  scopeType?: (typeof APP_SCOPE_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  scopeId?: string;

  @IsOptional()
  @IsIn([...APP_SCOPE_TYPES])
  grantType?: (typeof APP_SCOPE_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(64)
  grantValue?: string | null;
}

export class CreateAppDto {
  @IsString()
  @Length(2, 30)
  name!: string;

  @IsString()
  @Length(2, 20)
  type!: string;

  @IsString()
  @Length(10, 300)
  description!: string;

  @IsIn([...APP_STATUSES])
  status!: (typeof APP_STATUSES)[number];

  @IsOptional()
  @IsIn([...APP_MOUNT_TYPES])
  mountType?: (typeof APP_MOUNT_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  entryUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  meta?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  iconUrl?: string | null;

  @IsString()
  @Matches(/^[a-z0-9-]{3,40}$/)
  slug!: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sort?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  offlineNotice?: string | null;

  @IsOptional()
  @IsString()
  replacementAppId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AppGrantDto)
  grants?: AppGrantDto[];
}

export class UpdateAppDto {
  @IsOptional()
  @IsString()
  @Length(2, 30)
  name?: string;

  @IsOptional()
  @IsString()
  @Length(2, 20)
  type?: string;

  @IsOptional()
  @IsString()
  @Length(10, 300)
  description?: string;

  @IsOptional()
  @IsIn([...APP_STATUSES])
  status?: (typeof APP_STATUSES)[number];

  @IsOptional()
  @IsIn([...APP_MOUNT_TYPES])
  mountType?: (typeof APP_MOUNT_TYPES)[number];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  entryUrl?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  meta?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  iconUrl?: string | null;

  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]{3,40}$/)
  slug?: string;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(9999)
  sort?: number;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  offlineNotice?: string | null;

  @IsOptional()
  @IsString()
  replacementAppId?: string | null;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AppGrantDto)
  grants?: AppGrantDto[];
}

export class ListAppsQueryDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  type?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class AdminListAppsQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}
