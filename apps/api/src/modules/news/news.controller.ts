import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { CurrentUser, Permissions, Public, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import {
  NewsCreateDto,
  NewsLikeDto,
  NewsListQueryDto,
  NewsManageQueryDto,
  NewsPinDto,
  NewsPublishDto,
  NewsShareDto,
  NewsUpdateDto,
  NewsViewDto,
} from './dto';
import { NewsService } from './news.service';
import { parseMultipart } from './xlsx';

@Controller('news')
export class NewsController {
  constructor(private readonly news: NewsService) {}

  @Get()
  @Permissions('news.read')
  list(@Query() query: NewsListQueryDto) {
    return this.news.list(query);
  }

  @Get('categories')
  @Permissions('news.read')
  categories() {
    return this.news.categories();
  }

  @Get('manage')
  @Permissions('news.manage')
  manage(@Query() query: NewsManageQueryDto, @CurrentUser() user: JwtPayload) {
    return this.news.manageList(query, user);
  }

  @Post()
  @Permissions('news.publish')
  create(@Body() dto: NewsCreateDto, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.create(dto, user, meta);
  }

  @Post('import')
  @Permissions('news.manage')
  async import(@Req() req: FastifyRequest, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    const contentType = String(req.headers['content-type'] ?? '');
    const body = req.body as Buffer | undefined;
    if (!Buffer.isBuffer(body)) {
      return this.news.import(undefined, true, user, meta);
    }
    const parts = parseMultipart(body, contentType);
    const filePart = parts.find((part) => part.name === 'file');
    const dryPart = parts.find((part) => part.name === 'dryRun');
    const dryRun = dryPart ? /^(true|1|on)$/i.test(dryPart.data.toString('utf8').trim()) : true;
    return this.news.import(filePart?.data, dryRun, user, meta);
  }

  @Get('shared/:token')
  @Public()
  @Header('Cache-Control', 'no-store')
  @Header('X-Robots-Tag', 'noindex, nofollow, noarchive')
  @Header('Referrer-Policy', 'no-referrer')
  shared(@Param('token') token: string) {
    return this.news.shared(token);
  }

  @Get(':id')
  @Permissions('news.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload, @Query('previewToken') previewToken?: string) {
    return this.news.detail(id, user, previewToken);
  }

  @Patch(':id')
  @Permissions('news.manage')
  update(
    @Param('id') id: string,
    @Body() dto: NewsUpdateDto,
    @Req() req: FastifyRequest,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    const raw = req.headers['if-match'];
    const ifMatch = Array.isArray(raw) ? raw[0] : raw;
    return this.news.update(id, dto, ifMatch, user, meta);
  }

  @Delete(':id')
  @Permissions('news.delete')
  @HttpCode(204)
  async remove(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    await this.news.remove(id, user, meta);
  }

  @Post(':id/views')
  @Permissions('news.read')
  view(@Param('id') id: string, @CurrentUser() user: JwtPayload, @Body() _dto: NewsViewDto) {
    return this.news.reportView(id, user.sub);
  }

  @Post(':id/like')
  @Permissions('news.read')
  like(@Param('id') id: string, @Body() dto: NewsLikeDto, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.setLike(id, user.sub, dto.liked, meta);
  }

  @Post(':id/share')
  @Permissions('news.read')
  share(@Param('id') id: string, @Body() dto: NewsShareDto, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.share(id, dto, user, meta);
  }

  @Delete(':id/share-links/:shareId')
  @Permissions('news.manage')
  @HttpCode(204)
  async revoke(
    @Param('id') id: string,
    @Param('shareId') shareId: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    await this.news.revokeShareLink(id, shareId, user, meta);
  }

  @Post(':id/publish')
  @Permissions('news.publish')
  publish(
    @Param('id') id: string,
    @Body() dto: NewsPublishDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.news.publish(id, dto?.publishedAt, user, meta);
  }

  @Post(':id/cancel-schedule')
  @Permissions('news.manage')
  cancelSchedule(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.cancelSchedule(id, user, meta);
  }

  @Post(':id/archive')
  @Permissions('news.manage')
  archive(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.archive(id, user, meta);
  }

  @Post(':id/restore')
  @Permissions('news.manage')
  restore(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.restore(id, user, meta);
  }

  @Post(':id/pin')
  @Permissions('news.manage')
  pin(@Param('id') id: string, @Body() dto: NewsPinDto, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.news.setPinned(id, dto.pinned, user, meta);
  }

  @Post(':id/preview-token')
  @Permissions('news.manage')
  previewToken(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.news.previewToken(id, user);
  }
}
