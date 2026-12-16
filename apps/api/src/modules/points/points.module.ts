import { Module } from '@nestjs/common';
import { AdminPointsController, PointsController } from './points.controller';
import { PointsOutboxWorker } from './points.outbox.worker';
import { PointsService } from './points.service';

@Module({
  controllers: [PointsController, AdminPointsController],
  providers: [PointsService, PointsOutboxWorker],
  exports: [PointsService],
})
export class PointsModule {}
