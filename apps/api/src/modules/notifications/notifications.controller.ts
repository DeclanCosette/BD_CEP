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
import { AuditService } from '../../infra/audit.service';
import {
  NotificationListQueryDto,
  ProcessOutboxDto,
  ReadAllDto,
  UpdatePreferencesDto,
} from './dto';
import { NotificationService } from './notifications.service';

@Controller('notifications')
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationService,
    private readonly audit: AuditService,
  ) {}

  @Get()
  @Permissions('notifications.read')
  async list(@CurrentUser() user: JwtPayload, @Query() query: NotificationListQueryDto) {
    return this.notifications.list(user.sub, query);
  }

  @Get('unread-count')
  @Permissions('notifications.read')
  async unreadCount(@CurrentUser() user: JwtPayload) {
    return this.notifications.unreadCount(user.sub);
  }

  @Get('preferences')
  @Permissions('notifications.read')
  async preferences(@CurrentUser() user: JwtPayload) {
    return this.notifications.getPreferences(user.sub);
  }

  @Patch('preferences')
  @Permissions('notifications.preference.write')
  async updatePreferences(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdatePreferencesDto,
    @Headers('if-match') ifMatch: string | undefined,
    @ReqMeta() meta: RequestMeta,
  ) {
    const expectedVersion = parseIfMatch(ifMatch);
    const before = await this.notifications.getPreferences(user.sub);
    const after = await this.notifications.updatePreferences(user.sub, dto, expectedVersion);
    await this.audit.record({
      actorId: user.sub,
      action: 'notification.preference.updated',
      targetType: 'notification_preference',
      targetId: user.sub,
      before,
      after,
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    return after;
  }

  @Post('read-all')
  @HttpCode(200)
  @Permissions('notifications.read')
  async readAll(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ReadAllDto,
    @ReqMeta() meta: RequestMeta,
  ) {
    const result = await this.notifications.readAll(user.sub, dto?.before);
    await this.audit.record({
      actorId: user.sub,
      action: 'notification.read_all',
      targetType: 'notification',
      targetId: null,
      after: { updatedCount: result.updatedCount, unreadCount: result.unreadCount },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    return result;
  }

  @Post(':id/read')
  @HttpCode(200)
  @Permissions('notifications.read')
  async markRead(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @ReqMeta() meta: RequestMeta,
  ) {
    const result = await this.notifications.markRead(user.sub, id);
    await this.audit.record({
      actorId: user.sub,
      action: 'notification.read',
      targetType: 'notification',
      targetId: id,
      after: { readAt: result.readAt, unreadCount: result.unreadCount },
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
    return result;
  }

  @Delete(':id')
  @HttpCode(204)
  @Permissions('notifications.read')
  async remove(
    @CurrentUser() user: JwtPayload,
    @Param('id') id: string,
    @ReqMeta() meta: RequestMeta,
  ): Promise<void> {
    await this.notifications.remove(user.sub, id);
    await this.audit.record({
      actorId: user.sub,
      action: 'notification.deleted',
      targetType: 'notification',
      targetId: id,
      ip: meta.ip,
      ua: meta.ua,
      requestId: meta.requestId,
    });
  }

  /**
   * 手动触发 Outbox 中 notification.requested 的消费。
   * 生产环境应由 Worker 定时调用；此处不引入 BullMQ。
   */
  @Post('process-outbox')
  @HttpCode(200)
  @Permissions('admin.access')
  async processOutbox(@Body() dto: ProcessOutboxDto) {
    const limit = dto?.limit ? Number(dto.limit) : 50;
    return this.notifications.processOutbox(Number.isFinite(limit) ? limit : 50);
  }
}

/** If-Match: W/"notif-pref-{userId}-{version}" 或直接给版本号。 */
function parseIfMatch(value?: string): number | undefined {
  if (!value) return undefined;
  const match = value.match(/(\d+)\s*"?\s*$/);
  if (!match) return undefined;
  const version = Number(match[1]);
  return Number.isFinite(version) ? version : undefined;
}
