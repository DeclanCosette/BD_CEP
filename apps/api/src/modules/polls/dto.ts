import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsISO8601,
  IsIn,
  IsOptional,
  IsString,
  Length,
  MaxLength,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const trimEach = ({ value }: { value: unknown }): unknown =>
  Array.isArray(value)
    ? value.map((item) => (typeof item === 'string' ? item.trim() : item))
    : value;

const toBool = ({ value }: { value: unknown }): boolean | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  if (typeof value === 'boolean') return value;
  return value === '1' || value === 'true';
};

export class PollListQueryDto {
  @IsOptional()
  @IsIn(['all', 'open', 'closed'])
  status?: 'all' | 'open' | 'closed';

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  mine?: boolean;

  /** v1.0 只接受 `poll`；`survey` 由 Service 返回 422。 */
  @IsOptional()
  @IsIn(['poll', 'survey'])
  kind?: 'poll' | 'survey';

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  limit?: number;
}

export class CreatePollDto {
  @Transform(trim)
  @IsString()
  @Length(5, 60)
  title!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string;

  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @Length(1, 50, { each: true })
  options!: string[];

  @IsOptional()
  @IsBoolean()
  multi?: boolean;

  @IsISO8601()
  endAt!: string;

  @IsOptional()
  @IsBoolean()
  allowRevote?: boolean;

  @IsOptional()
  @IsBoolean()
  publish?: boolean;

  @IsOptional()
  @IsIn(['poll', 'survey'])
  kind?: 'poll' | 'survey';

  @IsOptional()
  @IsBoolean()
  anonymous?: boolean;
}

export class UpdatePollDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(5, 60)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(500)
  description?: string | null;

  @IsOptional()
  @IsISO8601()
  endAt?: string;

  @IsOptional()
  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(2)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @Length(1, 50, { each: true })
  options?: string[];

  @IsOptional()
  @IsBoolean()
  allowRevote?: boolean;

  @IsOptional()
  @IsIn(['draft', 'open', 'cancelled'])
  status?: 'draft' | 'open' | 'cancelled';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  reason?: string;

  @IsOptional()
  @IsBoolean()
  confirm?: boolean;
}

export class CastVoteDto {
  @Transform(trimEach)
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  optionIds!: string[];

  @IsOptional()
  @IsIn(['web', 'wecom'])
  source?: 'web' | 'wecom';
}

export class ClosePollDto {
  @Transform(trim)
  @IsString()
  @Length(2, 100)
  reason!: string;

  @IsBoolean()
  confirm!: boolean;
}

export class PollResultsQueryDto {
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  preview?: boolean;
}

export class AdminPollListQueryDto {
  @IsOptional()
  @IsIn(['all', 'draft', 'open', 'closed', 'cancelled'])
  status?: 'all' | 'draft' | 'open' | 'closed' | 'cancelled';

  @IsOptional()
  @IsIn(['all', 'poll', 'survey'])
  kind?: 'all' | 'poll' | 'survey';

  @IsOptional()
  @IsString()
  id?: string;

  @IsOptional()
  @IsString()
  authorId?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(50)
  q?: string;

  @IsOptional()
  @IsISO8601()
  from?: string;

  @IsOptional()
  @IsISO8601()
  to?: string;

  @IsOptional()
  @IsIn(['json', 'csv'])
  format?: 'json' | 'csv';

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  preview?: boolean;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  limit?: number;
}
