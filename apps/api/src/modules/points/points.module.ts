import { Module } from '@nestjs/common';
import { AdminPointsController, PointsController } from './points.controller';
import { PointsService } from './points.service';

@Module({
  controllers: [PointsController, AdminPointsController],
  providers: [PointsService],
  exports: [PointsService],
})
export class PointsModule {}
