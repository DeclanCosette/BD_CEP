import { Body, Controller, Post, Get, Param, Query } from '@nestjs/common';
import { IsInt, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { Permissions } from '../../common/decorators';
import { StorageService } from '../../infra/storage.service';
import { PrismaService } from '../../infra/prisma.service';

export class PresignUploadDto {
  @IsString()
  @MinLength(1)
  filename!: string;

  @IsString()
  @MinLength(3)
  contentType!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(200 * 1024 * 1024)
  size?: number;

  /** 业务用途，用于对象 key 前缀：albums/news/docs/avatars/cards */
  @IsOptional()
  @IsString()
  scope?: string;
}

@Controller('media')
export class MediaController {
  constructor(
    private readonly storage: StorageService,
    private readonly prisma: PrismaService,
  ) {}

  /** 预签名直传：前端 PUT uploadUrl，然后提交返回的 key。 */
  @Post('presign-upload')
  @Permissions('albums.upload')
  async presign(@Body() dto: PresignUploadDto) {
    const ext = (dto.filename.split('.').pop() ?? 'bin').toLowerCase().replace(/[^a-z0-9]/g, '');
    const scope = (dto.scope ?? 'misc').replace(/[^a-z0-9-]/gi, '');
    const key = `${scope}/${new Date().toISOString().slice(0, 10)}/${randomUUID()}.${ext}`;
    const result = await this.storage.presignPut(key, dto.contentType);

    const asset = await this.prisma.mediaAsset.create({
      data: {
        key,
        mime: dto.contentType,
        size: dto.size ?? 0,
        status: 'pending',
      },
    });

    return { ...result, mediaId: asset.id, publicUrl: this.storage.publicUrl(key) };
  }

  @Post('complete')
  @Permissions('albums.upload')
  async complete(@Body() body: { mediaId: string }) {
    const asset = await this.prisma.mediaAsset.update({
      where: { id: body.mediaId },
      data: { status: 'ready' },
    });
    return { id: asset.id, key: asset.key, url: this.storage.publicUrl(asset.key) };
  }

  @Get(':key/signed-url')
  async signedUrl(@Param('key') key: string, @Query('expiresIn') expiresIn?: string) {
    const seconds = Math.min(Number(expiresIn ?? 600) || 600, 3600);
    return { url: await this.storage.presignGet(decodeURIComponent(key), seconds) };
  }
}
