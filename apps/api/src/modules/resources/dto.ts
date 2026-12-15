import { IsIn, IsOptional, IsString, Length, MaxLength } from 'class-validator';

/** 兼容文档中的 `gift` 与共享枚举中的 `give`，入库统一为 `give`。 */
export const RESOURCE_KIND_INPUTS = ['give', 'gift', 'borrow', 'swap'] as const;
export const RESOURCE_KINDS = ['give', 'borrow', 'swap'] as const;
export const RESOURCE_CONFIRM_ACTIONS = [
  'accept',
  'reject',
  'handover',
  'complete',
  'cancel',
] as const;

export type ResourceKindValue = (typeof RESOURCE_KINDS)[number];
export type ResourceConfirmAction = (typeof RESOURCE_CONFIRM_ACTIONS)[number];

export class CreateResourceDto {
  @IsString()
  @Length(2, 50)
  title!: string;

  @IsIn(RESOURCE_KIND_INPUTS)
  kind!: (typeof RESOURCE_KIND_INPUTS)[number];

  @IsString()
  @Length(10, 400)
  description!: string;

  @IsOptional()
  @IsString()
  @Length(2, 50)
  want?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  mediaId?: string | null;
}

export class UpdateResourceDto {
  @IsOptional()
  @IsString()
  @Length(2, 50)
  title?: string;

  @IsOptional()
  @IsIn(RESOURCE_KIND_INPUTS)
  kind?: (typeof RESOURCE_KIND_INPUTS)[number];

  @IsOptional()
  @IsString()
  @Length(10, 400)
  description?: string;

  @IsOptional()
  @IsString()
  @Length(2, 50)
  want?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  mediaId?: string | null;
}

export class CreateResourceRequestDto {
  @IsOptional()
  @IsIn(['apply', 'waitlist'])
  type?: 'apply' | 'waitlist';

  @IsOptional()
  @IsString()
  @MaxLength(120)
  message?: string;
}

export class ConfirmResourceDto {
  @IsString()
  requestId!: string;

  @IsIn(RESOURCE_CONFIRM_ACTIONS)
  action!: ResourceConfirmAction;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  note?: string;
}
