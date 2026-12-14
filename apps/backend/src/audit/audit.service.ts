import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AuditActorType, Prisma } from '../generated/prisma/client';

@Injectable()
export class AuditService {
  constructor(private prisma: PrismaService) {}

  async log(entry: {
    gymId?: string | null;
    actorType?: AuditActorType;
    actorId?: string | null;
    action: string;
    entityType: string;
    entityId: string;
    metadata?: Prisma.InputJsonValue;
  }) {
    const actorType = entry.actorType ?? AuditActorType.USER;

    return this.prisma.auditLog.create({
      data: {
        gymId: entry.gymId ?? null,
        actorType,
        actorId: actorType === AuditActorType.USER ? entry.actorId : null,
        action: entry.action,
        entityType: entry.entityType,
        entityId: entry.entityId,
        metadata: entry.metadata ?? Prisma.JsonNull,
      },
    });
  }
}