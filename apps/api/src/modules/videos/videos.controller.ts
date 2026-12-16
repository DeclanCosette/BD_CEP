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
  Res,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import type { Permission } from '@bd/shared';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import {
  ArchiveVideoDto,
  CreateVideoDto,
  EndLiveDto,
  PlaybackTicketDto,
  PublishVideoDto,
  ReserveVideoDto,
  UpdateVideoDto,
  VideoListQueryDto,
} from './dto';
import { VideosService } from './videos.service';

function actorOf(user: JwtPayload) {
  return { userId: user.sub, permissions: (user.permissions ?? []) as Permission[] };
}

@Controller('videos')
export class VideosController {
  constructor(private readonly videos: VideosService) {}

  @Get()
  @Permissions('videos.read')
  list(@CurrentUser() user: JwtPayload, @Query() query: VideoListQueryDto) {
    return this.videos.list(actorOf(user), query);
  }

  @Post()
  @Permissions('videos.manage')
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateVideoDto, @ReqMeta() meta: RequestMeta) {
    return this.videos.create(actorOf(user), dto, meta);
  }

  @Get(':id')
  @Permissions('videos.read')
  detail(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.videos.detail(actorOf(user), id);
  }

  @Patch(':id')
  @Permissions('videos.manage')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateVideoDto,
    @ReqMeta() meta: RequestMeta,
    @Headers('if-match') ifMatch?: string,
  ) {
    return this.videos.update(actorOf(user), id, dto, ifMatch, meta);
  }

  @Post(':id/reserve')
  @Permissions('videos.reserve')
  async reserve(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: ReserveVideoDto,
    @ReqMeta() meta: RequestMeta,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.videos.reserve(actorOf(user), id, dto ?? {}, meta);
    void reply.status(result.statusCode);
    return result.body;
  }

  @Delete(':id/reserve')
  @HttpCode(204)
  @Permissions('videos.reserve')
  async cancelReserve(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.videos.cancelReserve(actorOf(user), id, meta);
  }

  @Post(':id/playback-ticket')
  @HttpCode(200)
  @Permissions('videos.read')
  ticket(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: PlaybackTicketDto,
  ) {
    return this.videos.playbackTicket(actorOf(user), id);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @Permissions('videos.manage')
  publish(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: PublishVideoDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.videos.publish(actorOf(user), id, dto ?? {}, meta);
  }

  @Post(':id/live/end')
  @HttpCode(200)
  @Permissions('videos.live.end')
  endLive(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: EndLiveDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.videos.endLive(actorOf(user), id, dto ?? {}, meta);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @Permissions('videos.manage')
  archive(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: ArchiveVideoDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.videos.archive(actorOf(user), id, dto, meta);
  }
}
