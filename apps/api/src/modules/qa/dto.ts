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

export class QuestionListQueryDto {
  @IsOptional()
  @IsIn(['all', 'unsolved', 'solved'])
  filter?: 'all' | 'unsolved' | 'solved';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(12)
  tag?: string;

  /** 仅支持 `me`；其他值由 Service 返回 422。 */
  @IsOptional()
  @IsString()
  authorId?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class SimilarQueryDto {
  @Transform(trim)
  @IsString()
  @Length(1, 60)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  tags?: string;
}

export class AnswerListQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateQuestionDto {
  @Transform(trim)
  @IsString()
  @Length(5, 60)
  title!: string;

  @Transform(trim)
  @IsString()
  @Length(10, 800)
  body!: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Length(1, 12, { each: true })
  tags?: string[];
}

export class UpdateQuestionDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(5, 60)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(10, 800)
  body?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(5)
  @IsString({ each: true })
  @Length(1, 12, { each: true })
  tags?: string[];

  @IsOptional()
  @IsBoolean()
  resubmit?: boolean;
}

export class CreateAnswerDto {
  @Transform(trim)
  @IsString()
  @Length(1, 2000)
  body!: string;
}

export class ReportQuestionDto {
  @Transform(trim)
  @IsString()
  @Length(5, 200)
  reason!: string;
}

export class ModerateQuestionDto {
  @IsIn(['pass', 'reject', 'archive', 'restore'])
  action!: 'pass' | 'reject' | 'archive' | 'restore';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(5, 200)
  reason?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  note?: string;
}
