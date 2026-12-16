import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { AuditService } from '../../infra/audit.service';
import { OutboxService } from '../../infra/outbox.service';
import { PrismaService } from '../../infra/prisma.service';

const TICK_MS = 30_000;

/**
 * 直播状态兜底任务：到 start_at 自动进入 live，到 end_at 自动转回放。
 * 单实例内的轻量定时器；多实例下通过 updateMany 的状态条件保证只推进一次。
 */
@Injectable()
export class VideosLiveScheduler implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('VideosLiveScheduler');
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly outbox: OutboxService,
    private readonly audit: AuditService,
  ) {}

  onModuleInit(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref?.();
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  private async tick(): Promise<void> {
    if (this.running) return;
    this.running = true;
    try {
      const now = new Date();
      await this.startDueLives(now);
      await this.endDueLives(now);
    } catch (error) {
      this.logger.warn(`live scheduler tick failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }

  private async startDueLives(now: Date): Promise<void> {
    const due = await this.prisma.video.findMany({
      where: {
        kind: 'live',
        status: 'scheduled',
        deletedAt: null,
        startAt: { lte: now },
        endAt: { gt: now },
        OR: [{ publishedAt: null }, { publishedAt: { lte: now } }],
      },
      select: { id: true },
      take: 50,
    });

    for (const video of due) {
      const result = await this.prisma.video.updateMany({
        where: { id: video.id, kind: 'live', status: 'scheduled' },
        data: { status: 'live', version: { increment: 1 } },
      });
      if (!result.count) continue;

      await this.outbox.publish(
        'video.live.started',
        { videoId: video.id, startedAt: now.toISOString() },
        null,
      );
      await this.audit.record({
        actorId: null,
        action: 'video.live.started',
        targetType: 'video',
        targetId: video.id,
        after: { status: 'live', startedAt: now.toISOString() },
      });
    }
  }

  private async endDueLives(now: Date): Promise<void> {
    const due = await this.prisma.video.findMany({
      where: {
        kind: 'live',
        status: 'live',
        deletedAt: null,
        endAt: { lte: now },
      },
      select: {
        id: true,
        title: true,
        startAt: true,
        publishedAt: true,
      },
      take: 50,
    });

    for (const video of due) {
      const duration = video.startAt
        ? Math.min(86400, Math.max(1, Math.round((now.getTime() - video.startAt.getTime()) / 1000)))
        : null;
      const result = await this.prisma.video.updateMany({
        where: { id: video.id, kind: 'live', status: 'live' },
        data: {
          kind: 'recorded',
          status: 'ended',
          streamUrl: null,
          playbackStatus: 'processing',
          transcodeStatus: 'processing',
          publishedAt: video.publishedAt ?? now,
          ...(duration === null ? {} : { duration }),
          version: { increment: 1 },
        },
      });
      if (!result.count) continue;

      await this.outbox.publish(
        'video.live.ended',
        { videoId: video.id, endedAt: now.toISOString(), reason: 'auto' },
        null,
      );
      await this.outbox.publish('search.reindex', { type: 'videos', id: video.id, action: 'upsert' }, null);
      await this.audit.record({
        actorId: null,
        action: 'video.live.ended',
        targetType: 'video',
        targetId: video.id,
        before: { kind: 'live', status: 'live' },
        after: {
          kind: 'recorded',
          status: 'ended',
          endedAt: now.toISOString(),
          reason: 'auto',
        },
      });
    }
  }
}
