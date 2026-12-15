import { Module } from '@nestjs/common';
import { AdminCareController, CareController } from './care.controller';
import { CareService } from './care.service';

@Module({
  controllers: [CareController, AdminCareController],
  providers: [CareService],
  exports: [CareService],
})
export class CareModule {}
