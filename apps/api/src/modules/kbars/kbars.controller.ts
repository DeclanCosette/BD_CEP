import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { KbarsService } from './kbars.service';
import {
  CreateKbarApplicationDto,
  CreatePostDto,
  DeletePostQueryDto,
  KbarListQueryDto,
  LikeDto,
  MemberListQueryDto,
  MyApplicationsQueryDto,
  PatchMemberDto,
  PatchPostDto,
  PinDto,
  PostListQueryDto,
} from './dto';

@Controller('kbars')
export class KbarsController {
  constructor(private readonly kbars: KbarsService) {}

  @Get()
  @Permissions('kbars.read')
  list(@CurrentUser() user: JwtPayload, @Query() query: KbarListQueryDto) {
    return this.kbars.list(user, query);
  }

  @Post('applications')
  @Permissions('kbars.apply')
  apply(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateKbarApplicationDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.kbars.apply(user, dto, meta);
  }

  @Get('applications/mine')
  @Permissions('kbars.read')
  myApplications(@CurrentUser() user: JwtPayload, @Query() query: MyApplicationsQueryDto) {
    return this.kbars.myApplications(user, query);
  }

  @Delete(':id')
  @Permissions('kbars.moderate')
  @HttpCode(204)
  deleteKbar(@CurrentUser() user: JwtPayload, @Param('id') id: string, @ReqMeta() meta: RequestMeta) {
    return this.kbars.deleteKbar(user, id, meta);
  }

  @Get(':id')
  @Permissions('kbars.read')
  detail(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.kbars.detail(user, id);
  }

  @Post(':id/join')
  @Permissions('kbars.join')
  @HttpCode(200)
  join(@CurrentUser() user: JwtPayload, @Param('id') id: string, @ReqMeta() meta: RequestMeta) {
    return this.kbars.join(user, id, meta);
  }

  @Delete(':id/join')
  @Permissions('kbars.join')
  @HttpCode(204)
  leave(@CurrentUser() user: JwtPayload, @Param('id') id: string, @ReqMeta() meta: RequestMeta) {
    return this.kbars.leave(user, id, meta);
  }

  @Get(':id/posts')
  @Permissions('kbars.read')
  posts(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Query() query: PostListQueryDto) {
    return this.kbars.posts(user, id, query);
  }

  @Post(':id/posts')
  @Permissions('kbars.post.create')
  createPost(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: CreatePostDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.kbars.createPost(user, id, dto, meta);
  }

  @Post('posts/:id/like')
  @Permissions('kbars.read')
  @HttpCode(200)
  like(@CurrentUser() user: JwtPayload, @Param('id') id: string, @Body() dto: LikeDto) {
    return this.kbars.likePost(user, id, dto);
  }

  @Delete('posts/:id')
  @Permissions('kbars.read')
  @HttpCode(204)
  deletePost(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query() query: DeletePostQueryDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.kbars.deletePost(user, id, query.reason, meta);
  }

  @Patch(':id/posts/:postId')
  @Permissions('kbars.read')
  patchPost(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Body() dto: PatchPostDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.kbars.patchPost(user, id, postId, dto, meta);
  }

  @Patch(':id/posts/:postId/pin')
  @Permissions('kbars.read')
  pinPost(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('postId') postId: string,
    @Body() dto: PinDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.kbars.pinPost(user, id, postId, dto, meta);
  }

  @Get(':id/members')
  @Permissions('kbars.read')
  members(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Query() query: MemberListQueryDto,
  ) {
    return this.kbars.members(user, id, query);
  }

  @Patch(':id/members/:uid')
  @Permissions('kbars.read')
  patchMember(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Param('uid') uid: string,
    @Body() dto: PatchMemberDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.kbars.patchMember(user, id, uid, dto, meta);
  }
}
