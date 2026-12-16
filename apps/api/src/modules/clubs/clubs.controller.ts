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
import { ClubsService } from './clubs.service';
import {
  ActivityListQueryDto,
  CancelActivityDto,
  ClubListQueryDto,
  CreateActivityDto,
  CreateClubDto,
  UpdateActivityDto,
  UpdateClubDto,
} from './dto';

@Controller('clubs')
export class ClubsController {
  constructor(private readonly clubs: ClubsService) {}

  @Get()
  @Permissions('clubs.read')
  list(@Query() query: ClubListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.clubs.list(query, user);
  }

  @Get(':id')
  @Permissions('clubs.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.clubs.detail(id, user);
  }

  @Post()
  @Permissions('clubs.manage')
  create(@Body() dto: CreateClubDto, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.clubs.createClub(dto, user, meta);
  }

  @Patch(':id')
  @Permissions('clubs.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateClubDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.updateClub(id, dto, user, meta);
  }

  @Post(':id/members')
  @Permissions('clubs.join')
  join(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.clubs.join(id, user, meta);
  }

  @Delete(':id/members/:userId')
  @Permissions('clubs.join')
  leave(
    @Param('id') id: string,
    @Param('userId') userId: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.leave(id, userId, user, meta);
  }

  @Get(':id/activities')
  @Permissions('clubs.read')
  activities(
    @Param('id') id: string,
    @Query() query: ActivityListQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.clubs.listActivities(id, query, user);
  }

  @Post(':id/activities')
  @Permissions('clubs.activity.create')
  createActivity(
    @Param('id') id: string,
    @Body() dto: CreateActivityDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.createActivity(id, dto, user, meta);
  }

  @Get(':id/activities/:activityId')
  @Permissions('clubs.read')
  activity(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.clubs.getActivity(id, activityId, user);
  }

  @Patch(':id/activities/:activityId')
  @Permissions('clubs.activity.create')
  updateActivity(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @Body() dto: UpdateActivityDto,
    @CurrentUser() user: JwtPayload,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.updateActivity(id, activityId, dto, user, ifMatch, meta);
  }

  @Post(':id/activities/:activityId/cancel')
  @HttpCode(200)
  @Permissions('clubs.activity.create')
  cancelActivity(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @Body() dto: CancelActivityDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.cancelActivity(id, activityId, dto.reason, user, meta);
  }

  @Post(':id/activities/:activityId/rsvp')
  @Permissions('clubs.join')
  rsvp(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.rsvp(id, activityId, user, meta);
  }

  @Delete(':id/activities/:activityId/rsvp')
  @Permissions('clubs.join')
  cancelRsvp(
    @Param('id') id: string,
    @Param('activityId') activityId: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.clubs.cancelRsvp(id, activityId, user, meta);
  }
}
