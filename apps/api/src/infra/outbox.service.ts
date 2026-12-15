import { Injectable } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';

export interface OutboxEnvelope<T = unknown> {
  eventId: string;
  eventType: string;
  version: number;
  occurredAt: string;
  actorId?: string | null;
  data: T;
}

/** 事务内落 Outbox，Worker 异步投递；这里只负责写入，不做二次转发。 */
@Injectable()
export class OutboxService {
  constructor(private readonly prisma: PrismaService) {}

  async publish<T>(eventType: string, data: T, actorId?: string | null): Promise<OutboxEnvelope<T>> {
    const envelope: OutboxEnvelope<T> = {
      eventId: randomUUID(),
      eventType,
      version: 1,
      occurredAt: new Date().toISOString(),
      actorId: actorId ?? null,
      data,
    };
    await this.prisma.outbox.create({
      data: {
        id: randomUUID(),
        eventType,
        payload: envelope as never,
        status: 'pending',
      },
    });
    return envelope;
  }
}
