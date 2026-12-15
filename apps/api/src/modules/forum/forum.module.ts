import { Module } from '@nestjs/common';
import { ForumAdminController, ForumController, ForumReviewController } from './forum.controller';
import { ForumService } from './forum.service';

@Module({
  controllers: [ForumController, ForumAdminController, ForumReviewController],
  providers: [ForumService],
  exports: [ForumService],
})
export class ForumModule {}
