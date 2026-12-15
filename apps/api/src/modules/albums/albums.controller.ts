import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { AlbumsService } from './albums.service';
import { AddPhotoDto, CreateAlbumDto, ReorderPhotosDto, SetCoverDto, UpdateAlbumDto } from './dto';

@Controller('albums')
export class AlbumsController {
  constructor(private readonly albums: AlbumsService) {}

  @Get()
  @Permissions('albums.read')
  list(
    @CurrentUser() user: JwtPayload,
    @Query('visibility') visibility?: string,
    @Query('sort') sort?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.albums.list(user, { visibility, sort, cursor, limit });
  }

  @Post()
  @Permissions('albums.create')
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateAlbumDto, @ReqMeta() meta: RequestMeta) {
    return this.albums.create(user, dto, meta);
  }

  @Get(':id')
  @Permissions('albums.read')
  detail(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.albums.detail(user, id);
  }

  @Patch(':id')
  // albums.manage 是资源级权限（admin 或 reviewer/CEO 且为相册 owner），EMPLOYEE_PERMISSIONS 不包含该码；
  // 守卫只要求登录，admin 或 reviewer/CEO owner 校验在 Service.assertManage 完成。
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateAlbumDto,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.albums.update(user, id, dto, ifMatch, meta);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('albums.delete')
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.albums.remove(user, id, ifMatch, meta);
  }

  @Get(':id/photos')
  @Permissions('albums.read')
  photos(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.albums.photos(user, id, { cursor, limit });
  }

  @Post(':id/photos')
  @HttpCode(200)
  @Permissions('albums.upload')
  addPhoto(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: AddPhotoDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.albums.addPhoto(user, id, dto, meta);
  }

  @Delete(':id/photos/:photoId')
  // albums.manage 属资源级权限（admin 或 reviewer/CEO 且为相册 owner），由 Service.assertManage 校验。
  deletePhoto(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('photoId') photoId: string,
    @Query('version') versionRaw: string | undefined,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    const version = Number(versionRaw);
    return this.albums.deletePhoto(user, id, photoId, Number.isFinite(version) ? version : undefined, ifMatch, meta);
  }

  @Post(':id/photos/reorder')
  @HttpCode(200)
  // albums.manage 属资源级权限（admin 或 reviewer/CEO 且为相册 owner），由 Service.assertManage 校验。
  reorder(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: ReorderPhotosDto,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.albums.reorder(user, id, dto, ifMatch, meta);
  }

  @Post(':id/cover')
  @HttpCode(200)
  // albums.manage 属资源级权限（admin 或 reviewer/CEO 且为相册 owner），由 Service.assertManage 校验。
  setCover(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: SetCoverDto,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.albums.setCover(user, id, dto, ifMatch, meta);
  }
}
