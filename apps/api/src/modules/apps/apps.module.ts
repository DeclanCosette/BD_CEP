import { Module } from '@nestjs/common';
import { AppsAdminController, AppsController } from './apps.controller';
import { AppsService } from './apps.service';

@Module({
  controllers: [AppsController, AppsAdminController],
  providers: [AppsService],
  exports: [AppsService],
})
export class AppsModule {}
