import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import {
  CommentListQueryDto,
  CreateCommentDto,
  CreateForumPostDto,
  ForumPostListQueryDto,
  PinPostDto,
  ReviewListQueryDto,
  ReviewPassDto,
  ReviewRejectDto,
  SetLikeDto,
  UpdateForumPostDto,
} from './dto';
import { ForumService } from './forum.service';

@Controller('forum')
export class ForumController {
  constructor(private readonly forum: ForumService) {}

  @Get('posts')
  @Permissions('forum.read')
  list(@Query() query: ForumPostListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.forum.listPosts(query, user);
  }

  @Get('posts/:id')
  @Permissions('forum.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.forum.getPost(id, user);
  }

  @Post('posts')
  @Permissions('forum.post.create')
  create(
    @Body() dto: CreateForumPostDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.createPost(dto, user, meta);
  }

  @Patch('posts/:id')
  @Permissions('forum.post.create')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateForumPostDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.updatePost(id, dto, user, meta);
  }

  @Delete('posts/:id')
  @HttpCode(204)
  @Permissions('forum.post.delete.own')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.forum.deletePost(id, user, meta);
  }

  @Post('posts/:id/like')
  @HttpCode(200)
  @Permissions('forum.read')
  like(
    @Param('id') id: string,
    @Body() dto: SetLikeDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.setLike(id, dto, user, meta);
  }

  @Get('posts/:id/comments')
  @Permissions('forum.read')
  comments(
    @Param('id') id: string,
    @Query() query: CommentListQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.forum.listComments(id, query, user);
  }

  @Post('posts/:id/comments')
  @Permissions('forum.comment.create')
  comment(
    @Param('id') id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.createComment(id, dto, user, meta);
  }

  @Delete('comments/:id')
  @HttpCode(204)
  @Permissions('forum.comment.delete.own')
  async removeComment(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.forum.deleteComment(id, user, meta);
  }
}

@Controller('admin/forum')
export class ForumAdminController {
  constructor(private readonly forum: ForumService) {}

  @Patch('posts/:id/pin')
  @Permissions('forum.post.moderate')
  pin(
    @Param('id') id: string,
    @Body() dto: PinPostDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.pinPost(id, dto, user, meta);
  }
}

@Controller('admin/reviews')
export class ForumReviewController {
  constructor(private readonly forum: ForumService) {}

  @Get()
  @Permissions('admin.review.read')
  list(@Query() query: ReviewListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.forum.listReviews(query, user);
  }

  @Post(':id/pass')
  @HttpCode(200)
  @Permissions('admin.review.act')
  pass(
    @Param('id') id: string,
    @Body() dto: ReviewPassDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.passReview(id, dto, user, meta);
  }

  @Post(':id/reject')
  @HttpCode(200)
  @Permissions('admin.review.act')
  reject(
    @Param('id') id: string,
    @Body() dto: ReviewRejectDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.forum.rejectReview(id, dto, user, meta);
  }
}
