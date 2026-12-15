import { Injectable, Logger } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { PrismaService } from './prisma.service';

export interface AuditInput {
  actorId?: string | null;
  action: string;
  targetType?: string | null;
  targetId?: string | null;
  before?: unknown;
  after?: unknown;
  ip?: string | null;
  ua?: string | null;
  requestId?: string | null;
}

/** 审计只追加、不修改；失败不得影响业务主流程。 */
@Injectable()
export class AuditService {
  private readonly logger = new Logger('AuditService');

  constructor(private readonly prisma: PrismaService) {}

  async record(input: AuditInput): Promise<void> {
    try {
      await this.prisma.auditLog.create({
        data: {
          id: randomUUID(),
          actorId: input.actorId ?? null,
          action: input.action,
          targetType: input.targetType ?? null,
          targetId: input.targetId ?? null,
          before: (input.before ?? undefined) as never,
          after: (input.after ?? undefined) as never,
          ip: input.ip ?? null,
          ua: input.ua ?? null,
          requestId: input.requestId ?? null,
        },
      });
    } catch (error) {
      this.logger.warn(`audit write failed: ${(error as Error).message}`);
    }
  }
}
