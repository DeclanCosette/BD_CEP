import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { QaService } from './qa.service';
import {
  AnswerListQueryDto,
  CreateAnswerDto,
  CreateQuestionDto,
  ModerateQuestionDto,
  QuestionListQueryDto,
  ReportQuestionDto,
  SimilarQueryDto,
  UpdateQuestionDto,
} from './dto';

@Controller('qa')
export class QaController {
  constructor(private readonly qa: QaService) {}

  @Get('questions')
  @Permissions('qa.read')
  list(@Query() query: QuestionListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.qa.listQuestions(query, user);
  }

  @Get('questions/similar')
  @Permissions('qa.read')
  similar(@Query() query: SimilarQueryDto, @CurrentUser() user: JwtPayload) {
    return this.qa.suggestSimilar(query.title, query.tags, user);
  }

  @Get('questions/:id')
  @Permissions('qa.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.qa.getQuestion(id, user);
  }

  @Post('questions')
  @Permissions('qa.question.create')
  create(
    @Body() dto: CreateQuestionDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.qa.createQuestion(dto, user, meta);
  }

  @Patch('questions/:id')
  @Permissions('qa.question.create')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateQuestionDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.qa.updateQuestion(id, dto, user, meta);
  }

  @Delete('questions/:id')
  @HttpCode(204)
  @Permissions('qa.question.delete.own')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.qa.deleteQuestion(id, user, meta);
  }

  @Get('questions/:id/answers')
  @Permissions('qa.read')
  answers(
    @Param('id') id: string,
    @Query() query: AnswerListQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.qa.listAnswers(id, query, user);
  }

  @Post('questions/:id/answers')
  @Permissions('qa.answer.create')
  answer(
    @Param('id') id: string,
    @Body() dto: CreateAnswerDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.qa.createAnswer(id, dto, user, meta);
  }

  @Post('questions/:id/report')
  @HttpCode(200)
  @Permissions('qa.read')
  report(
    @Param('id') id: string,
    @Body() dto: ReportQuestionDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.qa.reportQuestion(id, dto, user, meta);
  }

  @Post('questions/:id/moderate')
  @HttpCode(200)
  @Permissions('qa.moderate')
  moderate(
    @Param('id') id: string,
    @Body() dto: ModerateQuestionDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.qa.moderateQuestion(id, dto, user, meta);
  }

  @Post('answers/:id/vote')
  @HttpCode(200)
  @Permissions('qa.answer.vote')
  vote(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.qa.vote(id, user, meta);
  }

  @Post('answers/:id/helpful')
  @HttpCode(200)
  @Permissions('qa.answer.vote')
  helpful(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.qa.vote(id, user, meta);
  }

  @Delete('answers/:id/vote')
  @HttpCode(204)
  @Permissions('qa.answer.vote')
  async unvote(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.qa.unvote(id, user, meta);
  }

  @Post('answers/:id/accept')
  @HttpCode(200)
  @Permissions('qa.answer.accept')
  accept(@Param('id') id: string, @CurrentUser() user: JwtPayload, @ReqMeta() meta: RequestMeta) {
    return this.qa.acceptAnswer(id, user, meta);
  }

  @Delete('answers/:id')
  @HttpCode(204)
  @Permissions('qa.answer.create')
  async removeAnswer(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.qa.deleteAnswer(id, user, meta);
  }
}
