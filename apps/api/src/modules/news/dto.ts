import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const NEWS_CATEGORY_CODES = ['company_news', 'notice', 'culture', 'industry'] as const;
export type NewsCategoryCode = (typeof NEWS_CATEGORY_CODES)[number];

export const NEWS_STATUSES = ['draft', 'published', 'archived'] as const;

export class NewsListQueryDto {
  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  tag?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(20)
  limit?: number;
}

export class NewsManageQueryDto {
  @IsOptional()
  @IsIn(['all', 'draft', 'published', 'scheduled', 'archived', 'deleted'])
  status?: string;

  @IsOptional()
  @IsString()
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  q?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  limit?: number;
}

export class NewsCreateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  summary?: string | null;

  @IsString()
  @IsIn(NEWS_CATEGORY_CODES as unknown as string[])
  category!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  coverKey?: string | null;

  @IsArray()
  body!: unknown[];

  @IsOptional()
  @IsIn(['draft', 'published'])
  status?: 'draft' | 'published';

  @IsOptional()
  @IsString()
  publishedAt?: string | null;
}

export class NewsUpdateDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  summary?: string | null;

  @IsOptional()
  @IsString()
  @IsIn(NEWS_CATEGORY_CODES as unknown as string[])
  category?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  tags?: string[];

  @IsOptional()
  @IsString()
  coverKey?: string | null;

  @IsOptional()
  @IsArray()
  body?: unknown[];
}

export class NewsPublishDto {
  @IsOptional()
  @IsString()
  publishedAt?: string | null;
}

export class NewsLikeDto {
  @IsBoolean()
  liked!: boolean;
}

export class NewsViewDto {
  @IsOptional()
  @IsString()
  @MaxLength(80)
  sessionId?: string;
}

export class NewsShareDto {
  @IsIn(['link', 'forum', 'external'])
  channel!: 'link' | 'forum' | 'external';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number;
}

export class NewsPinDto {
  @IsBoolean()
  pinned!: boolean;
}
