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
import { ResourcesService } from './resources.service';
import {
  ConfirmResourceDto,
  CreateResourceDto,
  CreateResourceRequestDto,
  UpdateResourceDto,
} from './dto';

@Controller('resources')
export class ResourcesController {
  constructor(private readonly resources: ResourcesService) {}

  @Get()
  @Permissions('resources.read')
  list(
    @CurrentUser() user: JwtPayload,
    @Query('kind') kind?: string,
    @Query('status') status?: string,
    @Query('q') q?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.resources.list(user, { kind, status, q, cursor, limit });
  }

  @Get('mine')
  @Permissions('resources.read')
  mine(
    @CurrentUser() user: JwtPayload,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.resources.mine(user, { status, cursor, limit });
  }

  @Get('requests/mine')
  @Permissions('resources.read')
  myRequests(
    @CurrentUser() user: JwtPayload,
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.resources.myRequests(user, { status, cursor, limit });
  }

  @Get(':id')
  @Permissions('resources.read')
  detail(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.resources.detail(user, id);
  }

  @Post()
  @Permissions('resources.create')
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateResourceDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.resources.create(user, dto, meta);
  }

  @Patch(':id')
  @Permissions('resources.create')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateResourceDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.resources.update(user, id, dto, meta);
  }

  @Post(':id/request')
  @Permissions('resources.request')
  request(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: CreateResourceRequestDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.resources.request(user, id, dto, meta);
  }

  @Post(':id/confirm')
  @Permissions('resources.request')
  confirm(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: ConfirmResourceDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.resources.confirm(user, id, dto, meta);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('resources.create')
  async offline(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.resources.offline(user, id, meta);
  }
}
