import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const VISIBILITIES = ['all', 'department'] as const;

export class CreateAlbumDto {
  @IsString()
  @MinLength(1)
  title!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsString()
  date!: string;

  @IsString()
  @IsIn(VISIBILITIES)
  visibility!: 'all' | 'department';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  departmentIds?: string[];
}

export class UpdateAlbumDto {
  @IsOptional()
  @IsString()
  title?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  date?: string;

  @IsOptional()
  @IsString()
  @IsIn(VISIBILITIES)
  visibility?: 'all' | 'department';

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  departmentIds?: string[];

  @IsInt()
  @Min(1)
  version!: number;
}

export class AddPhotoDto {
  @IsString()
  @MinLength(1)
  mediaId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  caption?: string;

  @IsOptional()
  @IsString()
  @IsIn(['web', 'wecom'])
  albumUploadSource?: 'web' | 'wecom';
}

export class ReorderPhotosDto {
  @IsArray()
  @ArrayMaxSize(500)
  @IsString({ each: true })
  photoIds!: string[];

  @IsInt()
  @Min(1)
  version!: number;
}

export class SetCoverDto {
  @IsString()
  @MinLength(1)
  photoId!: string;

  @IsInt()
  @Min(1)
  version!: number;
}
