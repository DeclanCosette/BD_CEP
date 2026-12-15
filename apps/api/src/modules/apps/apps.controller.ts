import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { AppsService } from './apps.service';
import {
  AdminListAppsQueryDto,
  CreateAppDto,
  ListAppsQueryDto,
  UpdateAppDto,
} from './dto';

@Controller('apps')
export class AppsController {
  constructor(private readonly apps: AppsService) {}

  @Get()
  @Permissions('apps.read')
  list(@CurrentUser() user: JwtPayload, @Query() query: ListAppsQueryDto) {
    return this.apps.list(user, query);
  }

  @Get(':id/entry')
  @Permissions('apps.read')
  entry(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.apps.entry(user, id);
  }

  @Get(':id')
  @Permissions('apps.read')
  detail(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.apps.detail(user, id);
  }
}

@Controller('admin/apps')
export class AppsAdminController {
  constructor(private readonly apps: AppsService) {}

  @Get()
  @Permissions('apps.manage')
  list(@Query() query: AdminListAppsQueryDto) {
    return this.apps.adminList(query);
  }

  @Get('grant-options')
  @Permissions('apps.manage')
  grantOptions() {
    return this.apps.grantOptions();
  }

  @Post()
  @Permissions('apps.manage')
  create(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateAppDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.apps.create(user, dto, meta);
  }

  @Patch(':id')
  @Permissions('apps.manage')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateAppDto,
    @ReqMeta() meta: RequestMeta,
    @Headers('if-match') ifMatch?: string,
  ) {
    return this.apps.update(user, id, dto, meta, ifMatch);
  }
}
