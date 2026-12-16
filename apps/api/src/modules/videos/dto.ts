import {
  IsIn,
  IsInt,
  IsISO8601,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export const VIDEO_KIND_INPUTS = ['live', 'replay', 'upcoming', 'recorded'] as const;

export class VideoListQueryDto {
  @IsOptional()
  @IsString()
  kind?: string;

  @IsOptional()
  @IsString()
  cursor?: string;

  @IsOptional()
  @IsString()
  scope?: string;

  @IsOptional()
  @IsString()
  limit?: string;
}

export class ReserveVideoDto {
  @IsOptional()
  @IsIn(['detail', 'list', 'notification'])
  source?: 'detail' | 'list' | 'notification';
}

export class PlaybackTicketDto {
  @IsOptional()
  @IsIn(['auto'])
  quality?: 'auto';
}

export class CreateVideoDto {
  @IsIn(VIDEO_KIND_INPUTS)
  kind!: 'live' | 'replay' | 'upcoming' | 'recorded';

  @IsString()
  @MinLength(2)
  @MaxLength(80)
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  hostId?: string;

  @IsOptional()
  @IsString()
  coverKey?: string | null;

  @IsOptional()
  @IsString()
  vodFileId?: string | null;

  /** 扩展字段：schema 无 vod_file_id，用 playback_url 承载可播放源。 */
  @IsOptional()
  @IsString()
  playbackUrl?: string | null;

  @IsOptional()
  @IsString()
  streamUrl?: string | null;

  @IsOptional()
  @IsISO8601()
  startAt?: string | null;

  @IsOptional()
  @IsISO8601()
  endAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(86400)
  durationSeconds?: number | null;

  @IsOptional()
  @IsIn(['draft'])
  status?: 'draft';
}

export class UpdateVideoDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  @IsString()
  hostId?: string;

  @IsOptional()
  @IsString()
  coverKey?: string | null;

  @IsOptional()
  @IsString()
  vodFileId?: string | null;

  /** 扩展字段，同 CreateVideoDto。 */
  @IsOptional()
  @IsString()
  playbackUrl?: string | null;

  @IsOptional()
  @IsString()
  streamUrl?: string | null;

  @IsOptional()
  @IsISO8601()
  startAt?: string | null;

  @IsOptional()
  @IsISO8601()
  endAt?: string | null;

  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(86400)
  durationSeconds?: number | null;
}

export class PublishVideoDto {
  @IsOptional()
  @IsISO8601()
  publishedAt?: string | null;
}

export class ArchiveVideoDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  reason!: string;
}

export class EndLiveDto {
  @IsOptional()
  @IsString()
  playbackUrl?: string | null;
}
