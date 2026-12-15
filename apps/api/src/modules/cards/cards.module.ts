import { Module } from '@nestjs/common';
import { AdminCardThemesController, AdminCardsController, CardsController } from './cards.controller';
import { CardsService } from './cards.service';

@Module({
  controllers: [CardsController, AdminCardsController, AdminCardThemesController],
  providers: [CardsService],
  exports: [CardsService],
})
export class CardsModule {}
