import { Module } from '@nestjs/common';
import { GameAdminController, GameController } from './game.controller';
import { GameService } from './game.service';

@Module({
  controllers: [GameController, GameAdminController],
  providers: [GameService],
})
export class GameModule {}
