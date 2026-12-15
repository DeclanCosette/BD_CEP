import { Transform } from 'class-transformer';
import {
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

export const FEEDBACK_REASONS = [
  'inaccurate',
  'missing_citation',
  'outdated',
  'irrelevant',
  'too_long',
  'other',
] as const;

export type FeedbackReason = (typeof FEEDBACK_REASONS)[number];

export class CreateConversationDto {
  /** 1—30 字；为空时由首条回答后自动生成（M1 关闭时使用默认标题）。 */
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 30)
  title?: string | null;
}

export class ConversationListQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class ConversationDetailQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  /** v1.0 默认全含；保留参数以兼容契约。 */
  @IsOptional()
  @IsString()
  include?: string;
}

export class SendMessageDto {
  /** 长度与字符集由 Service 校验，以便返回 AI_QUESTION_TOO_LONG 领域错误码。 */
  @Transform(trim)
  @IsString()
  content!: string;

  @IsOptional()
  @IsString()
  @MaxLength(64)
  clientMessageId?: string;
}

export class FeedbackDto {
  @IsBoolean()
  helpful!: boolean;

  @IsOptional()
  @IsIn(FEEDBACK_REASONS)
  reason?: FeedbackReason | null;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  reasonText?: string | null;
}

export class ExportQueryDto {
  @IsOptional()
  @IsIn(['md'])
  format?: 'md';
}
