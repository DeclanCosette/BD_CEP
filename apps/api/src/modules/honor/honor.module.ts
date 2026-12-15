import { Module } from '@nestjs/common';
import { HonorAdminController, HonorController } from './honor.controller';
import { HonorService } from './honor.service';

@Module({
  controllers: [HonorController, HonorAdminController],
  providers: [HonorService],
})
export class HonorModule {}
