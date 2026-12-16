import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PointsService } from './points.service';

const TICK_MS = 30_000;

/**
 * 积分 Outbox 兜底任务：每 30s 消费 pending/failed 的积分事件。
 * 单实例内的轻量定时器；processOutbox 自带单飞保护，管理端点也可手动触发。
 */
@Injectable()
export class PointsOutboxWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger('PointsOutboxWorker');
  private timer: NodeJS.Timeout | undefined;
  private running = false;

  constructor(private readonly points: PointsService) {}

  onModuleInit(): void {
    if (process.env.NODE_ENV === 'test' || process.env.POINTS_OUTBOX_WORKER === 'false') return;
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
      const result = await this.points.processOutbox(50);
      if (result.dead > 0) {
        this.logger.warn(
          `points outbox has dead events: dead=${result.dead} failed=${result.failed}`,
        );
      }
    } catch (error) {
      this.logger.warn(`points outbox tick failed: ${(error as Error).message}`);
    } finally {
      this.running = false;
    }
  }
}
