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
import { FestivalBlessingCreateDto, FestivalClaimDto, FestivalUpdateDto } from './dto';
import { FestivalService } from './festival.service';

@Controller()
export class FestivalController {
  constructor(private readonly festival: FestivalService) {}

  @Get('festival/current')
  @Permissions('festival.read')
  current(
    @CurrentUser() user: JwtPayload,
    @Query() query: { festival?: string; cursor?: string; limit?: string },
  ) {
    return this.festival.current(user, query);
  }

  @Post('festival/:id/claim')
  @Permissions('festival.claim')
  claim(
    @Param('id') id: string,
    @Body() dto: FestivalClaimDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.festival.claim(id, dto.festivalId, user, meta);
  }

  @Get('festival/:id/blessings')
  @Permissions('festival.read')
  listBlessings(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @Query() query: { cursor?: string; limit?: string },
  ) {
    return this.festival.listBlessingsForFestival(user, id, query);
  }

  @Post('festival/:id/blessings')
  @Permissions('festival.blessing.create')
  createBlessing(
    @Param('id') id: string,
    @Body() dto: FestivalBlessingCreateDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.festival.createBlessing(id, dto, user, meta);
  }

  @Delete('festival/blessings/:id')
  @HttpCode(204)
  async deleteBlessing(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.festival.deleteBlessing(id, user, meta);
  }

  @Patch('admin/festivals/:id')
  @Permissions('festival.manage')
  update(
    @Param('id') id: string,
    @Body() dto: FestivalUpdateDto,
    @CurrentUser() user: JwtPayload,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.festival.update(id, dto, user, ifMatch, meta);
  }
}
