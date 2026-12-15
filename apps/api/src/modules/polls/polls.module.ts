import { Module } from '@nestjs/common';
import { AdminPollsController, PollsController } from './polls.controller';
import { PollsService } from './polls.service';

@Module({
  controllers: [PollsController, AdminPollsController],
  providers: [PollsService],
})
export class PollsModule {}
