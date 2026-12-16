import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import {
  AddCandidateDto,
  ClosePeriodDto,
  CreatePeriodDto,
  MemberSearchQueryDto,
  OpenPeriodDto,
  PeriodListQueryDto,
  PublishPeriodDto,
  RollbackPeriodDto,
  UpdatePeriodDto,
  VoteDto,
  WithdrawCandidateDto,
} from './dto';
import { HonorService } from './honor.service';

@Controller('honor')
export class HonorController {
  constructor(private readonly honor: HonorService) {}

  @Get('periods')
  @Permissions('honor.read')
  listPeriods(@Query() query: PeriodListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.honor.listPeriods(query, user);
  }

  @Get(':period')
  @Permissions('honor.read')
  getPeriod(@Param('period') period: string, @CurrentUser() user: JwtPayload) {
    return this.honor.getPeriod(period, user);
  }

  @Post(':period/candidates/:uid/vote')
  @HttpCode(200)
  @Permissions('honor.vote')
  vote(
    @Param('period') period: string,
    @Param('uid') uid: string,
    @Body() dto: VoteDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.vote(period, uid, dto, user, meta);
  }

  @Delete(':period/candidates/:uid/vote')
  @HttpCode(204)
  @Permissions('honor.vote')
  async unvote(
    @Param('period') period: string,
    @Param('uid') uid: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.honor.unvote(period, uid, user, meta);
  }

  @Get(':period/results')
  @Permissions('honor.read')
  getResults(@Param('period') period: string, @CurrentUser() user: JwtPayload) {
    return this.honor.getResults(period, user);
  }
}

@Controller('admin/honor')
export class HonorAdminController {
  constructor(private readonly honor: HonorService) {}

  @Get('members')
  @Permissions('honor.manage')
  searchMembers(@Query() query: MemberSearchQueryDto) {
    return this.honor.searchMembers(query);
  }

  @Post('periods')
  @Permissions('honor.manage')
  createPeriod(
    @Body() dto: CreatePeriodDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.createPeriod(dto, user, meta);
  }

  @Patch('periods/:id')
  @Permissions('honor.manage')
  updatePeriod(
    @Param('id') id: string,
    @Body() dto: UpdatePeriodDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.updatePeriod(id, dto, user, meta);
  }

  @Post('periods/:id/open')
  @HttpCode(200)
  @Permissions('honor.manage')
  openPeriod(
    @Param('id') id: string,
    @Body() dto: OpenPeriodDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.openPeriod(id, dto, user, meta);
  }

  @Post('periods/:id/close')
  @HttpCode(200)
  @Permissions('honor.manage')
  closePeriod(
    @Param('id') id: string,
    @Body() dto: ClosePeriodDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.closePeriod(id, dto, user, meta);
  }

  @Post('periods/:id/publish')
  @HttpCode(200)
  @Permissions('honor.manage')
  publishPeriod(
    @Param('id') id: string,
    @Body() dto: PublishPeriodDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.publishPeriod(id, dto, user, meta);
  }

  @Post('periods/:id/rollback')
  @HttpCode(200)
  @Permissions('honor.manage')
  rollbackPeriod(
    @Param('id') id: string,
    @Body() dto: RollbackPeriodDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.rollbackPeriod(id, dto, user, meta);
  }

  @Post('periods/:id/candidates')
  @Permissions('honor.manage')
  addCandidate(
    @Param('id') id: string,
    @Body() dto: AddCandidateDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.addCandidate(id, dto, user, meta);
  }

  @Delete('periods/:id/candidates/:uid')
  @HttpCode(200)
  @Permissions('honor.manage')
  withdrawCandidate(
    @Param('id') id: string,
    @Param('uid') uid: string,
    @Body() _dto: WithdrawCandidateDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.honor.withdrawCandidate(id, uid, user, meta);
  }
}
