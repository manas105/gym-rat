import { Injectable, Logger } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AuditActorType,
  FeeStatus,
  MemberMembershipStatus,
  SessionStatus,
} from '../generated/prisma/client';

@Injectable()
export class JobsService {
  private readonly logger = new Logger(JobsService.name);

  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  // 1. Every 15 minutes: release stale machine locks (> 45m) & close forgotten sessions (> 4h)
  @Cron('*/15 * * * *')
  async cleanupStaleFloorActivity() {
    const now = new Date();
    const machineCutoff = new Date(now.getTime() - 45 * 60 * 1000);
    const sessionCutoff = new Date(now.getTime() - 4 * 60 * 60 * 1000);

    const releasedMachines = await this.prisma.machineUsage.updateMany({
      where: {
        endedAt: null,
        startedAt: { lt: machineCutoff },
      },
      data: { endedAt: now },
    });

    // Also close any open machine locks tied to sessions being abandoned
    const staleSessions = await this.prisma.workoutSession.findMany({
      where: {
        status: SessionStatus.IN_PROGRESS,
        startedAt: { lt: sessionCutoff },
      },
      select: { id: true },
    });

    let abandonedCount = 0;

    if (staleSessions.length > 0) {
      const staleIds = staleSessions.map((s) => s.id);

      await this.prisma.$transaction(async (tx) => {
        await tx.machineUsage.updateMany({
          where: { sessionId: { in: staleIds }, endedAt: null },
          data: { endedAt: now },
        });

        const res = await tx.workoutSession.updateMany({
          where: { id: { in: staleIds }, status: SessionStatus.IN_PROGRESS },
          data: {
            status: SessionStatus.ABANDONED,
            endedAt: now, // Required by chk_workout_session_state
          },
        });
        abandonedCount = res.count;
      });
    }

    if (releasedMachines.count > 0 || abandonedCount > 0) {
      this.logger.log(
        `Floor cleanup: released ${releasedMachines.count} machines, abandoned ${abandonedCount} sessions`,
      );

      await this.audit.log({
        actorType: AuditActorType.SYSTEM,
        action: 'FLOOR_CLEANUP_EXECUTED',
        entityType: 'WorkoutSession',
        entityId: 'BATCH',
        metadata: {
          releasedMachines: releasedMachines.count,
          abandonedSessions: abandonedCount,
        },
      });
    }
  }

  // 2. Daily at 00:05 IST: expire ended memberships & mark unpaid past-due invoices OVERDUE
  @Cron('5 0 * * *', { timeZone: 'Asia/Kolkata' })
  async reconcileMembershipsAndInvoices() {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const [expiredMemberships, overdueFees] = await Promise.all([
      this.prisma.memberMembership.updateMany({
        where: {
          status: MemberMembershipStatus.ACTIVE,
          endDate: { lt: today },
        },
        data: { status: MemberMembershipStatus.EXPIRED },
      }),
      this.prisma.memberFee.updateMany({
        where: {
          status: { in: [FeeStatus.PENDING, FeeStatus.PARTIALLY_PAID] },
          dueDate: { lt: today },
        },
        data: { status: FeeStatus.OVERDUE },
      }),
    ]);

    if (expiredMemberships.count > 0 || overdueFees.count > 0) {
      this.logger.log(
        `Daily billing sweep: expired ${expiredMemberships.count} memberships, marked ${overdueFees.count} invoices OVERDUE`,
      );

      await this.audit.log({
        actorType: AuditActorType.SYSTEM,
        action: 'DAILY_BILLING_SWEEP',
        entityType: 'MemberFee',
        entityId: 'BATCH',
        metadata: {
          expiredMemberships: expiredMemberships.count,
          overdueInvoices: overdueFees.count,
        },
      });
    }
  }
}