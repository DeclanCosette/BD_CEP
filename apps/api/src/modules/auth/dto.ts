import { IsBoolean, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export class DevLoginDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  wecomUserId?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(64)
  username?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  password?: string;
}

export class WecomAuthorizeDto {
  @IsUrl({ require_tld: false })
  redirectUri!: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  redirect?: string;
}

export class WecomExchangeDto {
  @IsString()
  @MinLength(1)
  code!: string;

  @IsOptional()
  @IsString()
  state?: string;

  @IsUrl({ require_tld: false })
  redirectUri!: string;
}

export class RefreshDto {
  @IsOptional()
  @IsString()
  @MaxLength(32)
  deviceHint?: string;
}

export class LogoutDto {
  @IsOptional()
  @IsBoolean()
  allDevices?: boolean;
}

export class RevokeSessionDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  reason?: string;
}

export class RevokeAllDto {
  @IsOptional()
  @IsBoolean()
  exceptCurrent?: boolean;
}
