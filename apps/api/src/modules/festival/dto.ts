import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { FESTIVAL_STATUSES } from '@bd/shared';

export class FestivalClaimDto {
  @IsString()
  @MinLength(1)
  festivalId!: string;
}

export class FestivalBlessingCreateDto {
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  text!: string;
}

export class FestivalUpdateDto {
  @IsOptional()
  @IsIn(FESTIVAL_STATUSES)
  status?: (typeof FESTIVAL_STATUSES)[number];

  @IsOptional()
  @IsBoolean()
  blessingReadOnly?: boolean;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  gift?: string;

  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '日期格式应为 YYYY-MM-DD' })
  date?: string;

  // 管理端编辑弹窗需要名称/描述；OpenAPI FestivalUpdateRequest 未列，按扩展字段接收。
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(20)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(400)
  description?: string;
}
