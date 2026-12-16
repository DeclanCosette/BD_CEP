import { Module } from '@nestjs/common';
import { VideosController } from './videos.controller';
import { VideosLiveScheduler } from './videos.live-scheduler';
import { VideosService } from './videos.service';

@Module({
  controllers: [VideosController],
  providers: [VideosService, VideosLiveScheduler],
})
export class VideosModule {}
