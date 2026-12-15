import { Global, Module } from '@nestjs/common';
import { PrismaService } from './prisma.service';
import { RedisService } from './redis.service';
import { MeiliService } from './meili.service';
import { StorageService } from './storage.service';
import { AuditService } from './audit.service';
import { OutboxService } from './outbox.service';
import { DirectoryService } from './directory.service';
import { IdempotencyService } from './idempotency.service';

@Global()
@Module({
  providers: [
    PrismaService,
    RedisService,
    MeiliService,
    StorageService,
    AuditService,
    OutboxService,
    DirectoryService,
    IdempotencyService,
  ],
  exports: [
    PrismaService,
    RedisService,
    MeiliService,
    StorageService,
    AuditService,
    OutboxService,
    DirectoryService,
    IdempotencyService,
  ],
})
export class InfraModule {}
