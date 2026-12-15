import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { DocsService } from './docs.service';
import {
  ArchiveDocDto,
  CreateDocDto,
  DocFeedbackDto,
  DocListQueryDto,
  DocManageQueryDto,
  DocVersionListQueryDto,
  ImportDocsDto,
  PublishDocDto,
  UpdateDocDto,
} from './dto';

@Controller('docs')
export class DocsController {
  constructor(private readonly docs: DocsService) {}

  @Get()
  @Permissions('docs.read')
  list(@Query() query: DocListQueryDto, @CurrentUser() user: JwtPayload) {
    return this.docs.listDocs(query, user);
  }

  @Get('categories')
  @Permissions('docs.read')
  categories(@CurrentUser() user: JwtPayload) {
    return this.docs.listCategories(user);
  }

  @Get('manage')
  @Permissions('docs.update')
  manage(@Query() query: DocManageQueryDto, @CurrentUser() user: JwtPayload) {
    return this.docs.listForManage(query, user);
  }

  @Get(':id')
  @Permissions('docs.read')
  detail(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.docs.getDoc(id, user);
  }

  @Get(':id/export')
  @Permissions('docs.read')
  export(@Param('id') id: string, @CurrentUser() user: JwtPayload) {
    return this.docs.exportDoc(id, user);
  }

  @Get(':id/versions')
  @Permissions('docs.read')
  versions(
    @Param('id') id: string,
    @Query() query: DocVersionListQueryDto,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.docs.listVersions(id, query, user);
  }

  @Get(':id/versions/:version')
  @Permissions('docs.read')
  version(
    @Param('id') id: string,
    @Param('version') version: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.docs.getVersion(id, version, user);
  }

  @Post()
  @Permissions('docs.create')
  create(
    @Body() dto: CreateDocDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.createDoc(dto, user, meta);
  }

  @Post('import')
  @HttpCode(200)
  @Permissions('docs.create')
  import(
    @Body() dto: ImportDocsDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.importDocs(dto, user, meta);
  }

  @Patch(':id')
  @Permissions('docs.update')
  update(
    @Param('id') id: string,
    @Body() dto: UpdateDocDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.updateDoc(id, dto, user, meta);
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('docs.delete')
  async remove(
    @Param('id') id: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.docs.deleteDoc(id, user, meta);
  }

  @Post(':id/publish')
  @HttpCode(200)
  @Permissions('docs.publish')
  publish(
    @Param('id') id: string,
    @Body() dto: PublishDocDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.publishDoc(id, dto, user, meta);
  }

  @Post(':id/archive')
  @HttpCode(200)
  @Permissions('docs.publish')
  archive(
    @Param('id') id: string,
    @Body() dto: ArchiveDocDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.archiveDoc(id, dto, user, meta);
  }

  @Post(':id/feedback')
  @HttpCode(200)
  @Permissions('docs.feedback.write')
  feedback(
    @Param('id') id: string,
    @Body() dto: DocFeedbackDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.submitFeedback(id, dto, user, meta);
  }

  @Post(':id/versions/:version/rollback')
  @HttpCode(200)
  @Permissions('docs.publish')
  rollback(
    @Param('id') id: string,
    @Param('version') version: string,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.docs.rollback(id, version, user, meta);
  }
}
