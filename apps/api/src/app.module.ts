import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { InfraModule } from './infra/infra.module';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { PermissionsGuard } from './common/guards/permissions.guard';
import { RequestIdInterceptor } from './common/interceptors/request-id.interceptor';
import { IdempotencyInterceptor } from './common/interceptors/idempotency.interceptor';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';

// 全局能力
import { AuthModule } from './modules/auth/auth.module';
import { MediaModule } from './modules/media/media.module';
// 内容门户（M1）
import { HomeModule } from './modules/home/home.module';
import { NewsModule } from './modules/news/news.module';
import { AlbumsModule } from './modules/albums/albums.module';
import { VideosModule } from './modules/videos/videos.module';
import { FestivalModule } from './modules/festival/festival.module';
import { DocsModule } from './modules/docs/docs.module';
import { SearchModule } from './modules/search/search.module';
// 社区（M2）
import { ForumModule } from './modules/forum/forum.module';
import { KbarsModule } from './modules/kbars/kbars.module';
import { QaModule } from './modules/qa/qa.module';
// 组织（M2/M3）
import { AdminModule } from './modules/admin/admin.module';
import { ClubsModule } from './modules/clubs/clubs.module';
import { PollsModule } from './modules/polls/polls.module';
import { ResourcesModule } from './modules/resources/resources.module';
// 文化（M3）
import { CardsModule } from './modules/cards/cards.module';
import { CareModule } from './modules/care/care.module';
import { HonorModule } from './modules/honor/honor.module';
// 玩与学（M3/M4）
import { GameModule } from './modules/game/game.module';
import { AppsModule } from './modules/apps/apps.module';
import { AiModule } from './modules/ai/ai.module';
// 全局能力
import { NotificationsModule } from './modules/notifications/notifications.module';
import { PointsModule } from './modules/points/points.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: ['.env', '../../.env', '../../.env.local'],
    }),
    JwtModule.registerAsync({
      global: true,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.get<string>('JWT_SECRET') ?? 'dev-only-change-me',
        signOptions: { expiresIn: 15 * 60 },
      }),
    }),
    InfraModule,
    AuthModule,
    MediaModule,
    HomeModule,
    NewsModule,
    AlbumsModule,
    VideosModule,
    FestivalModule,
    DocsModule,
    SearchModule,
    ForumModule,
    KbarsModule,
    QaModule,
    AdminModule,
    ClubsModule,
    PollsModule,
    ResourcesModule,
    CardsModule,
    CareModule,
    HonorModule,
    GameModule,
    AppsModule,
    AiModule,
    NotificationsModule,
    PointsModule,
  ],
  providers: [
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: PermissionsGuard },
    { provide: APP_INTERCEPTOR, useClass: RequestIdInterceptor },
    { provide: APP_INTERCEPTOR, useClass: IdempotencyInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule {}
