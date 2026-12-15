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
import { CurrentUser, Permissions } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { GameService } from './game.service';
import {
  CreateQuestionDto,
  StartAttemptDto,
  SubmitAttemptDto,
  UpdateQuestionDto,
} from './dto';

@Controller('game')
export class GameController {
  constructor(private readonly game: GameService) {}

  @Get('questions')
  @Permissions('game.read')
  questions(@CurrentUser() user: JwtPayload) {
    return this.game.questions(user.sub);
  }

  @Get('leaderboard')
  @Permissions('game.read')
  leaderboard(@Query('limit') limit?: string) {
    return this.game.leaderboard(limit);
  }

  @Get('mine')
  @Permissions('game.read')
  mine(@CurrentUser() user: JwtPayload, @Query('limit') limit?: string) {
    return this.game.mine(user.sub, limit);
  }

  @Post('attempts')
  @Permissions('game.play')
  start(@CurrentUser() user: JwtPayload, @Body() dto: StartAttemptDto) {
    return this.game.start(user.sub, dto.quizCode);
  }

  @Post('attempts/:id/submit')
  @HttpCode(200)
  @Permissions('game.play')
  submit(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: SubmitAttemptDto,
  ) {
    return this.game.submit(user.sub, id, dto);
  }

  @Get('attempts/:id')
  @Permissions('game.read')
  attempt(@CurrentUser() user: JwtPayload, @Param('id') id: string) {
    return this.game.attempt(user.sub, id);
  }
}

@Controller('admin/game/questions')
export class GameAdminController {
  constructor(private readonly game: GameService) {}

  @Get()
  @Permissions('game.manage')
  list(
    @Query('status') status?: string,
    @Query('cursor') cursor?: string,
    @Query('limit') limit?: string,
  ) {
    return this.game.adminList({ status, cursor, limit });
  }

  @Post()
  @Permissions('game.manage')
  create(@CurrentUser() user: JwtPayload, @Body() dto: CreateQuestionDto) {
    return this.game.adminCreate(user.sub, dto);
  }

  @Patch(':id')
  @Permissions('game.manage')
  update(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @Body() dto: UpdateQuestionDto,
  ) {
    return this.game.adminUpdate(user.sub, id, dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('game.manage')
  async remove(@CurrentUser() user: JwtPayload, @Param('id') id: string): Promise<void> {
    await this.game.adminArchive(user.sub, id);
  }
}
