import { Module } from '@nestjs/common';
import { KbarsController } from './kbars.controller';
import { KbarsService } from './kbars.service';
import { CeoController } from './ceo.controller';
import { CeoService } from './ceo.service';

@Module({
  controllers: [KbarsController, CeoController],
  providers: [KbarsService, CeoService],
})
export class KbarsModule {}
