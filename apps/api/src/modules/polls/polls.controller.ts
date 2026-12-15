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
  Res,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { PollsService } from './polls.service';
import {
  AdminPollListQueryDto,
  CastVoteDto,
  ClosePollDto,
  CreatePollDto,
  PollListQueryDto,
  PollResultsQueryDto,
  UpdatePollDto,
} from './dto';

@Controller('polls')
export class PollsController {
  constructor(private readonly polls: PollsService) {}

  @Get()
  @Permissions('polls.read')
  list(@Query() query: PollListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.polls.list(query, user);
  }

  @Post()
  @Permissions('polls.create')
  create(
    @Body() dto: CreatePollDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.polls.create(dto, user, meta);
  }

  @Get(':id')
  @Permissions('polls.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.polls.get(id, user);
  }

  @Patch(':id')
  @Permissions('polls.manage')
  update(
    @Param('id') id: string,
    @Body() dto: UpdatePollDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.polls.update(id, dto, user, meta);
  }

  @Post(':id/votes')
  @HttpCode(200)
  @Permissions('polls.vote')
  vote(
    @Param('id') id: string,
    @Body() dto: CastVoteDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.polls.castVote(id, dto, user);
  }

  @Delete(':id/votes')
  @HttpCode(204)
  @Permissions('polls.vote')
  async retract(@Param('id') id: string, @CurrentUser() user: JwtPayload): Promise<void> {
    await this.polls.retractVote(id, user);
  }

  @Post(':id/close')
  @HttpCode(200)
  @Permissions('polls.close')
  close(
    @Param('id') id: string,
    @Body() dto: ClosePollDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.polls.close(id, dto, user, meta);
  }

  @Get(':id/results')
  @Permissions('polls.results.read')
  results(
    @Param('id') id: string,
    @Query() query: PollResultsQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.polls.results(id, query, user);
  }
}

@Controller('admin/polls')
export class AdminPollsController {
  constructor(private readonly polls: PollsService) {}

  @Get()
  @Permissions('admin.access', 'polls.manage')
  async list(
    @Query() query: AdminPollListQueryDto,
    @CurrentUser() user: JwtPayload,
    @Res({ passthrough: true }) reply: FastifyReply,
  ) {
    const result = await this.polls.adminList(query, user);
    if (typeof result === 'string') {
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', `attachment; filename="poll-${query.id}.csv"`);
    }
    return result;
  }
}
