import { Module } from '@nestjs/common';
import { NewsController } from './news.controller';
import { NewsService } from './news.service';
import { NewsMultipartParser } from './multipart.parser';

@Module({
  controllers: [NewsController],
  providers: [NewsService, NewsMultipartParser],
  exports: [NewsService],
})
export class NewsModule {}
