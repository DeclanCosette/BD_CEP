import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { CareService } from './care.service';
import {
  AdminAnniversaryQueryDto,
  AdminClaimQueryDto,
  AnniversaryDetailQueryDto,
  CareOverviewQueryDto,
  ClaimPackageDto,
  CreateCarePackageDto,
  CreateWishDto,
  PackageBoardQueryDto,
  PopupSeenDto,
  SendCoffeeDto,
  UpdateCareConfigDto,
  UpdateCarePackageDto,
} from './dto';

@Controller('care')
export class CareController {
  constructor(private readonly care: CareService) {}

  @Get('overview')
  @Permissions('care.read')
  overview(@Query() query: CareOverviewQueryDto, @CurrentUser() user: JwtPayload) {
    return this.care.overview(query, user);
  }

  @Get('anniversary/:id')
  @Permissions('care.read')
  anniversary(
    @Param('id') id: string,
    @Query() query: AnniversaryDetailQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.care.getAnniversary(id, query, user);
  }

  @Post('anniversary/:id/wishes')
  @Permissions('care.wish.create')
  createWish(
    @Param('id') id: string,
    @Body() dto: CreateWishDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.createWish(id, dto, user, meta);
  }

  @Get('birthday-wishes/:userId')
  @Permissions('care.read')
  birthdayWishes(@Param('userId') userId: string, @CurrentUser() user: JwtPayload) {
    return this.care.birthdayWishes(userId, user);
  }

  @Post('birthday-wishes/:userId')
  @Permissions('care.wish.create')
  createBirthdayWish(
    @Param('userId') userId: string,
    @Body() dto: CreateWishDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.createBirthdayWish(userId, dto, user, meta);
  }

  @Delete('wishes/:id')
  @HttpCode(204)
  @Permissions('care.wish.create')
  async deleteWish(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.care.deleteWish(id, user, meta);
  }

  @Post('anniversary/:id/coffee')
  @Permissions('care.coffee.send')
  sendCoffee(
    @Param('id') id: string,
    @Body() dto: SendCoffeeDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.sendCoffee(id, dto, user, meta);
  }

  @Post('anniversary/:id/popup-seen')
  @HttpCode(204)
  @Permissions('care.read')
  async popupSeen(
    @Param('id') id: string,
    @Body() dto: PopupSeenDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.care.markPopupSeen(id, dto, user, meta);
  }

  @Get('packages')
  @Permissions('care.read')
  packages(@Query() query: PackageBoardQueryDto, @CurrentUser() user: JwtPayload) {
    return this.care.packages(query, user);
  }

  @Get('packages/:id')
  @Permissions('care.read')
  packageDetail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.care.getPackage(id, user);
  }

  @Get('cards')
  @Permissions('care.read')
  cards(@CurrentUser() user: JwtPayload) {
    return this.care.cards(user);
  }

  @Get('claims')
  @Permissions('care.read')
  claims(@Query() query: AnniversaryDetailQueryDto, @CurrentUser() user: JwtPayload) {
    return this.care.myClaims(user, query);
  }

  @Post('packages/:id/claim')
  @Permissions('care.package.claim')
  claim(
    @Param('id') id: string,
    @Body() dto: ClaimPackageDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.claimPackage(id, dto, user, meta);
  }
}

@Controller('admin/care')
export class AdminCareController {
  constructor(private readonly care: CareService) {}

  @Get('anniversaries')
  @Permissions('care.manage')
  anniversaries(@Query() query: AdminAnniversaryQueryDto) {
    return this.care.adminAnniversaries(query);
  }

  @Get('claims')
  @Permissions('care.manage')
  claims(@Query() query: AdminClaimQueryDto) {
    return this.care.adminClaims(query);
  }

  @Get('config')
  @Permissions('care.manage')
  config() {
    return this.care.getConfig();
  }

  @Get('packages')
  @Permissions('care.manage')
  packages() {
    return this.care.adminPackages();
  }

  @Post('packages')
  @Permissions('care.manage')
  createPackage(
    @Body() dto: CreateCarePackageDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.createPackage(dto, user, meta);
  }

  @Patch('packages/:id')
  @Permissions('care.manage')
  updatePackage(
    @Param('id') id: string,
    @Body() dto: UpdateCarePackageDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.updatePackage(id, dto, user, meta);
  }

  @Patch('config')
  @Permissions('care.manage')
  updateConfig(
    @Body() dto: UpdateCareConfigDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.care.updateConfig(dto, user, meta);
  }
}
