import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { CeoService } from './ceo.service';
import {
  CeoListQueryDto,
  CreateCeoMessageDto,
  CreateReplyDto,
  LikeDto,
  PatchCeoMessageDto,
  PinCeoMessageDto,
  UpdateReplyDto,
} from './dto';

@Controller('ceo')
export class CeoController {
  constructor(private readonly ceo: CeoService) {}

  @Get('messages')
  @Permissions('ceo.read')
  list(@CurrentUser() user: JwtPayload, @Query() query: CeoListQueryDto) {
    return this.ceo.list(user, query);
  }

  @Post('messages')
  @Permissions('ceo.message.create')
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateCeoMessageDto, @ReqMeta() meta: RequestMeta) {
    return this.ceo.create(user, dto, meta);
  }

  @Post('messages/:id/like')
  @Permissions('ceo.read')
  @HttpCode(200)
  like(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: LikeDto) {
    return this.ceo.like(user, id, dto);
  }

  @Post('messages/:id/reply')
  @Permissions('ceo.reply')
  reply(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: CreateReplyDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.ceo.reply(user, id, dto, meta);
  }

  @Patch('messages/:id/reply')
  @Permissions('ceo.reply')
  updateReply(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateReplyDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.ceo.updateReply(user, id, dto, meta);
  }

  @Patch('messages/:id')
  @Permissions('ceo.moderate')
  patchMessage(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: PatchCeoMessageDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.ceo.patchMessage(user, id, dto, meta);
  }

  @Patch('messages/:id/pin')
  @Permissions('ceo.moderate')
  @HttpCode(200)
  pin(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: PinCeoMessageDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.ceo.pinMessage(user, id, dto, meta);
  }
}
