import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { CurrentUser, Permissions, ReqMeta, type RequestMeta } from '../../common/decorators';
import type { JwtPayload } from '../../common/request-types';
import { AdminService } from './admin.service';
import {
  AuditLogQueryDto,
  ChangeMemberStatusDto,
  ChangeRoleDto,
  MemberListQueryDto,
  MetricsQueryDto,
  SettingQueryDto,
  UpdateSettingDto,
} from './dto';

@Controller('admin')
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  // ------------------------------------------------------------------ 概览

  @Get('metrics')
  @Permissions('admin.access', 'admin.overview.read')
  metrics(@Query() query: MetricsQueryDto) {
    return this.admin.metrics(query.range);
  }

  /** 7 个页签的只读统计入口。 */
  @Get('stats')
  @Permissions('admin.access', 'admin.overview.read')
  stats() {
    return this.admin.stats();
  }

  /** 审核页签聚合；队列处理归 06/07/08。 */
  @Get('reviews/summary')
  @Permissions('admin.access', 'admin.review.read')
  reviewsSummary() {
    return this.admin.reviewsSummary();
  }

  // ---------------------------------------------------------------- 运营配置

  @Get('settings/keys')
  @Permissions('admin.access', 'admin.settings.read')
  settingKeys() {
    return this.admin.listSettingKeys();
  }

  @Get('settings')
  @Permissions('admin.access', 'admin.settings.read')
  getSetting(@Query() query: SettingQueryDto) {
    return this.admin.getSetting(query.key);
  }

  @Patch('settings')
  @Permissions('admin.access', 'admin.settings.write')
  updateSetting(
    @Query() query: SettingQueryDto,
    @Body() dto: UpdateSettingDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.admin.updateSetting(query.key, dto, user, meta);
  }

  // ------------------------------------------------------------------- 成员

  @Get('members')
  @Permissions('admin.access', 'admin.members.read')
  members(@Query() query: MemberListQueryDto) {
    return this.admin.listMembers(query);
  }

  @Patch('members/:id/role')
  @Permissions('admin.access', 'admin.members.role.write')
  changeRole(
    @Param('id') id: string,
    @Body() dto: ChangeRoleDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.admin.changeRole(id, dto, user, meta);
  }

  /** 启用/停用成员（停用即撤销全部会话）。 */
  @Patch('members/:id/status')
  @Permissions('admin.access', 'admin.members.role.write')
  changeMemberStatus(
    @Param('id') id: string,
    @Body() dto: ChangeMemberStatusDto,
    @CurrentUser() user: JwtPayload,
    @ReqMeta() meta: RequestMeta,
  ) {
    return this.admin.changeMemberStatus(id, dto, user, meta);
  }

  // ------------------------------------------------------------------- 角色

  @Get('roles')
  @Permissions('admin.access', 'admin.roles.read')
  roles() {
    return this.admin.listRoles();
  }

  // ---------------------------------------------------------------- 审计日志

  @Get('audit-logs')
  @Permissions('admin.access', 'admin.audit.read')
  auditLogs(@Query() query: AuditLogQueryDto) {
    return this.admin.listAuditLogs(query);
  }
}
