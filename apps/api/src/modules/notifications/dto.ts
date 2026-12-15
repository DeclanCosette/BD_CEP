import { Transform, Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';

const toBoolean = ({ value }: { value: unknown }): boolean | undefined => {
  if (value === undefined || value === null || value === '') return undefined;
  if (value === true || value === 'true' || value === '1' || value === 1) return true;
  if (value === false || value === 'false' || value === '0' || value === 0) return false;
  return undefined;
};

export class NotificationListQueryDto {
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  unread?: boolean;

  /** 可重复：?type=forum.comment&type=qa.answer */
  @IsOptional()
  type?: string | string[];

  @IsOptional()
  @IsString()
  @MaxLength(512)
  cursor?: string;

  @IsOptional()
  @IsString()
  @MaxLength(16)
  limit?: string;
}

export class ReadAllDto {
  /** 只标记 created_at <= before 的未读；缺省为服务端 now。 */
  @IsOptional()
  @IsString()
  @MaxLength(64)
  before?: string;
}

export class TypePreferenceDto {
  @IsString()
  @MaxLength(64)
  type!: string;

  @IsBoolean()
  enabled!: boolean;
}

export class QuietHoursDto {
  @IsOptional()
  @IsBoolean()
  enabled?: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: '时间格式必须为 HH:mm' })
  start?: string;

  @IsOptional()
  @IsString()
  @Matches(/^([01]\d|2[0-3]):[0-5]\d$/, { message: '时间格式必须为 HH:mm' })
  end?: string;
}

export class UpdatePreferencesDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => TypePreferenceDto)
  types?: TypePreferenceDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => QuietHoursDto)
  quietHours?: QuietHoursDto;
}

export class ProcessOutboxDto {
  @IsOptional()
  @IsString()
  @MaxLength(8)
  limit?: string;
}
