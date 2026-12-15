import { Transform } from 'class-transformer';
import {
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsUUID,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

export class ClubListQueryDto {
  @IsOptional()
  @IsIn(['all', 'mine'])
  joined?: 'all' | 'mine';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 20)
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

export class CreateClubDto {
  @Transform(trim)
  @IsString()
  @Length(2, 40)
  name!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(8)
  icon?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string;

  /** 缺省为当前管理员；指定时必须为有效用户。 */
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}

export class UpdateClubDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 40)
  name?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(8)
  icon?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  description?: string;
}

export class ActivityListQueryDto {
  @IsOptional()
  @IsIn(['upcoming', 'past', 'all', 'draft'])
  status?: 'upcoming' | 'past' | 'all' | 'draft';

  @IsOptional()
  @IsBoolean()
  includeArchived?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 60)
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

export class CreateActivityDto {
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  title!: string;

  /** 全局发布时可选；路径俱乐部优先，不一致由 Service 拒绝。 */
  @IsOptional()
  @IsUUID()
  clubId?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(400)
  description?: string;

  @IsDateString()
  startAt!: string;

  @IsOptional()
  @IsDateString()
  endAt?: string;

  @Transform(trim)
  @IsString()
  @Length(2, 60)
  place!: string;

  @IsInt()
  @Min(2)
  @Max(200)
  quota!: number;

  @IsOptional()
  @IsBoolean()
  waitlistEnabled?: boolean;

  @IsOptional()
  @IsDateString()
  rsvpDeadlineAt?: string | null;

  @IsOptional()
  @IsBoolean()
  publish?: boolean;
}

export class UpdateActivityDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(400)
  description?: string;

  @IsOptional()
  @IsDateString()
  startAt?: string;

  @IsOptional()
  @IsDateString()
  endAt?: string | null;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 60)
  place?: string;

  @IsOptional()
  @IsInt()
  @Min(2)
  @Max(200)
  quota?: number;

  @IsOptional()
  @IsBoolean()
  waitlistEnabled?: boolean;

  /** 仅允许 draft → published。 */
  @IsOptional()
  @IsIn(['published'])
  status?: 'published';

  @IsOptional()
  @IsDateString()
  rsvpDeadlineAt?: string | null;

  /** 仅允许 true：关闭报名。 */
  @IsOptional()
  @IsBoolean()
  rsvpClosed?: boolean;
}

export class CancelActivityDto {
  @Transform(trim)
  @IsString()
  @Length(1, 200)
  reason!: string;
}
