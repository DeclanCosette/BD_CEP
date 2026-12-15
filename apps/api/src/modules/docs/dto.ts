import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsDefined,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';

export const DOC_VISIBILITIES = ['all', 'department', 'admin'] as const;
export type DocVisibility = (typeof DOC_VISIBILITIES)[number];

const trim = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

const toBool = ({ value }: { value: unknown }): unknown =>
  value === true || value === 'true' || value === 1 || value === '1';

export class DocListQueryDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  q?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(40)
  category?: string;

  @IsOptional()
  @IsIn(['updated', 'popular', 'title'])
  sort?: 'updated' | 'popular' | 'title';

  @IsOptional()
  @IsIn(['all', 'mine', 'department'])
  scope?: 'all' | 'mine' | 'department';

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class DocManageQueryDto {
  @IsOptional()
  @IsIn(['all', 'draft', 'published', 'archived'])
  status?: 'all' | 'draft' | 'published' | 'archived';

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(40)
  category?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(60)
  q?: string;

  @IsOptional()
  @Transform(toBool)
  @IsBoolean()
  mine?: boolean;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class DocVersionListQueryDto {
  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class CreateDocDto {
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  title!: string;

  @Transform(trim)
  @IsString()
  @Length(1, 40)
  category!: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  summary?: string;

  /** 富文本 JSON 或 markdown 字符串，落库为 Json。 */
  @IsDefined()
  body!: unknown;

  @IsOptional()
  @IsIn([...DOC_VISIBILITIES])
  visibility?: DocVisibility;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  departmentIds?: string[];
}

export class UpdateDocDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(2, 120)
  title?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @Length(1, 40)
  category?: string;

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  summary?: string;

  @IsOptional()
  body?: unknown;

  @IsOptional()
  @IsIn([...DOC_VISIBILITIES])
  visibility?: DocVisibility;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  departmentIds?: string[];
}

export class PublishDocDto {
  @IsOptional()
  @IsIn([...DOC_VISIBILITIES])
  visibility?: DocVisibility;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(20)
  @IsString({ each: true })
  departmentIds?: string[];

  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  note?: string;
}

export class ArchiveDocDto {
  @IsOptional()
  @Transform(trim)
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class DocFeedbackDto {
  @IsBoolean()
  helpful!: boolean;
}

export class ImportDocItemDto extends CreateDocDto {}

export class ImportDocsDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => ImportDocItemDto)
  items!: ImportDocItemDto[];
}
