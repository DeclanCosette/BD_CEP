import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toBool = ({ value }: { value: unknown }): unknown =>
  value === true || value === 'true' || value === '1' || value === 1;

export const FORUM_BOARDS = ['chat', 'help', 'share', 'carpool', 'activity'] as const;
export const FORUM_STATUSES = ['published', 'pending', 'rejected', 'draft', 'all'] as const;
export const REVIEW_TARGET_TYPES = ['forum_post', 'qa_question', 'kbar_post', 'kbar_apply'] as const;

export class ForumPostListQueryDto {
  @IsOptional()
  @IsIn(['all', ...FORUM_BOARDS])
  board?: 'all' | (typeof FORUM_BOARDS)[number];

  @IsOptional()
  @IsIn(FORUM_STATUSES)
  status?: (typeof FORUM_STATUSES)[number];

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  mine?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(20)
  tag?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateForumPostDto {
  @IsIn(FORUM_BOARDS)
  board!: (typeof FORUM_BOARDS)[number];

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  body?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Length(1, 10, { each: true })
  tags?: string[];

  /** 默认 true；false 存草稿。 */
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  submit?: boolean;

  /** 先发后审策略下作者逐帖勾选送审。 */
  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  requestReview?: boolean;
}

export class UpdateForumPostDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(1000)
  body?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Length(1, 10, { each: true })
  tags?: string[];

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  submit?: boolean;
}

export class SetLikeDto {
  @Transform(toBool)
  @IsBoolean()
  liked!: boolean;
}

export class CommentListQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateCommentDto {
  @Transform(trim)
  @IsString()
  @Length(1, 500)
  body!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  parentId?: string;
}

export class ReviewListQueryDto {
  @IsOptional()
  @IsIn(['pending', 'approved', 'rejected', 'draft', 'all'])
  status?: 'pending' | 'approved' | 'rejected' | 'draft' | 'all';

  @IsOptional()
  @IsIn(['all', ...REVIEW_TARGET_TYPES])
  targetType?: 'all' | (typeof REVIEW_TARGET_TYPES)[number];

  @IsOptional()
  @IsIn(['all', ...FORUM_BOARDS])
  board?: 'all' | (typeof FORUM_BOARDS)[number];

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  mine?: boolean;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(30)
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

export class ReviewPassDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class ReviewRejectDto {
  @Transform(trim)
  @IsString()
  @Length(5, 200)
  reason!: string;
}

export class PinPostDto {
  @Transform(toBool)
  @IsBoolean()
  pinned!: boolean;
}
