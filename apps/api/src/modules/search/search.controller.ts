import { Controller, Get, Query, Res } from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { CurrentUser, Permissions } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { SearchService } from './search.service';

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  @Permissions('search.read')
  async query(
    @CurrentUser() user: JwtPayload,
    @Query('q') q: string | undefined,
    @Query('type') type: string | undefined,
    @Query('cursor') cursor: string | undefined,
    @Query('limit') limit: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.search.search(user, q, type, cursor, limit);
    if (result.degraded) void reply.header('X-Search-Degraded', '1');
    return result;
  }

  @Get('suggest')
  @Permissions('search.suggest')
  async suggest(
    @CurrentUser() user: JwtPayload,
    @Query('q') q: string | undefined,
    @Query('limit') limit: string | undefined,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.search.suggest(user, q, limit);
    if (result.degraded) void reply.header('X-Search-Degraded', '1');
    return result;
  }

  @Get('hot')
  @Permissions('search.suggest')
  async hot(@Query('limit') limit: string | undefined) {
    return this.search.hot(limit);
  }
}
