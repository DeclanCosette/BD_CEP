import {
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';

export class KbarListQueryDto {
  @IsOptional()
  @IsString()
  joined?: string;

  @IsOptional()
  @IsString()
  @Length(0, 30)
  q?: string;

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

export class CreateKbarApplicationDto {
  @IsString()
  name!: string;

  @IsString()
  description!: string;

  @IsString()
  reason!: string;
}

export class MyApplicationsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;
}

export class PostListQueryDto {
  @IsOptional()
  @IsIn(['published', 'pending', 'hidden', 'all'])
  status?: 'published' | 'pending' | 'hidden' | 'all';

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

export class CreatePostDto {
  @IsString()
  @Length(1, 400)
  body!: string;
}

export class LikeDto {
  @IsBoolean()
  liked!: boolean;
}

export class PinDto {
  @IsBoolean()
  pinned!: boolean;
}

export class PatchPostDto {
  @IsIn(['hidden', 'published'])
  status!: 'hidden' | 'published';

  @IsOptional()
  @IsString()
  @Length(0, 200)
  reason?: string;
}

export class DeletePostQueryDto {
  @IsOptional()
  @IsString()
  @Length(0, 200)
  reason?: string;
}

export class MemberListQueryDto {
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

export class PatchMemberDto {
  @IsOptional()
  @IsIn(['owner'])
  role?: 'owner';

  @IsOptional()
  @IsBoolean()
  removed?: boolean;
}

export class CeoListQueryDto {
  @IsOptional()
  @IsIn(['all', 'pending', 'replied', 'hidden'])
  status?: 'all' | 'pending' | 'replied' | 'hidden';

  @IsOptional()
  @IsIn(['recommended', 'latest', 'likes'])
  sort?: 'recommended' | 'latest' | 'likes';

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

export class CreateCeoMessageDto {
  @IsString()
  @Length(1, 500)
  body!: string;
}

export class CreateReplyDto {
  @IsString()
  @Length(1, 600)
  body!: string;
}

export class UpdateReplyDto {
  @IsString()
  @Length(1, 600)
  body!: string;

  @IsOptional()
  @IsString()
  @Length(0, 100)
  editReason?: string;
}

export class PatchCeoMessageDto {
  @IsBoolean()
  hidden!: boolean;

  @IsOptional()
  @IsString()
  @Length(0, 200)
  reason?: string;
}

export class PinCeoMessageDto {
  @IsBoolean()
  pinned!: boolean;
}
