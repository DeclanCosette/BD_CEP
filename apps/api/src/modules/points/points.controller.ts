import { Body, Controller, Get, Headers, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import {
  AdminLedgerQueryDto,
  AdminRankingQueryDto,
  CreateAdjustmentDto,
  DecideAdjustmentDto,
  LedgerQueryDto,
  RankingQueryDto,
  UpdatePointsRulesDto,
} from './dto';
import { PointsService } from './points.service';

@Controller('points')
export class PointsController {
  constructor(private readonly points: PointsService) {}

  @Get('me')
  @Permissions('points.read')
  me(@CurrentUser() user: JwtPayload) {
    return this.points.me(user);
  }

  @Get('ledger')
  @Permissions('points.ledger.read.self')
  ledger(@CurrentUser() user: JwtPayload, @Query() query: LedgerQueryDto) {
    return this.points.ledger(user, query);
  }

  @Get('ranking')
  @Permissions('points.ranking.read')
  ranking(@CurrentUser() user: JwtPayload, @Query() query: RankingQueryDto) {
    return this.points.ranking(user, query.window);
  }
}

@Controller('admin/points')
export class AdminPointsController {
  constructor(private readonly points: PointsService) {}

  @Get('rules')
  @Permissions('admin.access', 'points.manage')
  rules() {
    return this.points.rules();
  }

  @Patch('rules')
  @Permissions('admin.access', 'points.manage')
  updateRules(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdatePointsRulesDto,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.points.updateRules(user, dto, ifMatch, meta);
  }

  @Post('adjustments')
  @HttpCode(202)
  @Permissions('admin.access', 'points.adjust')
  createAdjustment(@CurrentUser() user: JwtPayload, @Body() dto: CreateAdjustmentDto) {
    return this.points.createAdjustment(user, dto);
  }

  @Post('adjustments/:id/decision')
  @HttpCode(200)
  @Permissions('admin.access', 'points.adjust')
  decide(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: DecideAdjustmentDto,
  ) {
    return this.points.decideAdjustment(user, id, dto);
  }

  @Get('ledger')
  @Permissions('admin.access', 'points.manage')
  ledger(@Query() query: AdminLedgerQueryDto) {
    return this.points.adminLedger(query);
  }

  @Get('ranking')
  @Permissions('admin.access', 'points.ranking.read')
  ranking(@Query() query: AdminRankingQueryDto) {
    return this.points.adminRanking(query);
  }

  @Post('process-outbox')
  @HttpCode(200)
  @Permissions('admin.access', 'points.manage')
  processOutbox() {
    return this.points.processOutbox();
  }
}
