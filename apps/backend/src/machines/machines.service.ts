import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AuditActorType,
  MachineStatus,
  MuscleGroup,
  SessionStatus,
} from '../generated/prisma/client';

@Injectable()
export class MachinesService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) { }

  async addMachines(
    branchId: string,
    data: { name: string; muscleGroup: MuscleGroup; quantity?: number },
  ) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, deletedAt: null },
      select: { id: true, gymId: true },
    });

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    const quantity = data.quantity || 1;
    const machinesToCreate = Array.from({ length: quantity }, (_, i) => ({
      name: quantity > 1 ? `${data.name.trim()} #${i + 1}` : data.name.trim(),
      muscleGroup: data.muscleGroup,
      branchId: branch.id,
      gymId: branch.gymId,
      status: MachineStatus.ACTIVE,
      qrToken: randomBytes(32).toString('hex'),
    }));

    return this.prisma.machine.createMany({ data: machinesToCreate });
  }

  async getBranchMachines(branchId: string) {
    const machines = await this.prisma.machine.findMany({
      where: { branchId },
      include: {
        usageLogs: {
          where: { endedAt: null },
          select: { id: true, sessionId: true, startedAt: true },
          take: 1,
        },
      },
      orderBy: { name: 'asc' },
    });

    return machines.map(({ usageLogs, ...machine }) => ({
      ...machine,
      isInUse: usageLogs.length > 0,
      effectiveStatus:
        machine.status !== MachineStatus.ACTIVE
          ? machine.status
          : usageLogs.length > 0
            ? 'IN_USE'
            : 'AVAILABLE',
    }));
  }

  // Live floor snapshot for the Staff Monitor
  async getLiveFloor(branchId: string) {
    const now = Date.now();

    const [machines, activeSessionsCount] = await Promise.all([
      this.prisma.machine.findMany({
        where: { branchId, status: { not: MachineStatus.RETIRED } },
        include: {
          usageLogs: {
            where: { endedAt: null },
            take: 1,
            include: {
              session: {
                select: {
                  id: true,
                  member: {
                    select: {
                      id: true,
                      gymMembership: {
                        select: {
                          user: { select: { name: true, email: true } },
                        },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        orderBy: [{ muscleGroup: 'asc' }, { name: 'asc' }],
      }),
      this.prisma.workoutSession.count({
        where: { branchId, status: SessionStatus.IN_PROGRESS },
      }),
    ]);

    const items = machines.map(({ usageLogs, ...machine }) => {
      const openUsage = usageLogs[0] ?? null;
      const effectiveStatus =
        machine.status !== MachineStatus.ACTIVE
          ? machine.status
          : openUsage
            ? 'IN_USE'
            : 'AVAILABLE';

      return {
        id: machine.id,
        name: machine.name,
        muscleGroup: machine.muscleGroup,
        status: machine.status,
        qrToken: machine.qrToken,
        effectiveStatus,
        activeUsage: openUsage
          ? {
            usageId: openUsage.id,
            sessionId: openUsage.sessionId,
            startedAt: openUsage.startedAt,
            elapsedMinutes: Math.max(
              0,
              Math.floor((now - openUsage.startedAt.getTime()) / 60000),
            ),
            memberName: openUsage.session.member.gymMembership.user.name,
            memberEmail: openUsage.session.member.gymMembership.user.email,
          }
          : null,
      };
    });

    const activePool = items.filter((m) => m.status === MachineStatus.ACTIVE);
    const inUse = items.filter((m) => m.effectiveStatus === 'IN_USE').length;
    const available = items.filter(
      (m) => m.effectiveStatus === 'AVAILABLE',
    ).length;
    const maintenance = items.filter(
      (m) => m.status === MachineStatus.MAINTENANCE,
    ).length;

    return {
      updatedAt: new Date().toISOString(),
      summary: {
        total: items.length,
        inUse,
        available,
        maintenance,
        activeSessionsCount,
        utilizationPercent:
          activePool.length > 0
            ? Math.round((inUse / activePool.length) * 100)
            : 0,
      },
      machines: items,
    };
  }

  // Staff override: release a forgotten machine lock immediately
  async forceReleaseMachine(machineId: string, actorId: string) {
    const machine = await this.prisma.machine.findUnique({
      where: { id: machineId },
      select: { id: true, gymId: true, name: true },
    });

    if (!machine) throw new NotFoundException('Machine not found');

    const now = new Date();
    const released = await this.prisma.machineUsage.updateMany({
      where: { machineId, endedAt: null },
      data: { endedAt: now },
    });

    if (released.count > 0) {
      await this.audit.log({
        gymId: machine.gymId,
        actorType: AuditActorType.USER,
        actorId,
        action: 'MACHINE_FORCE_RELEASED',
        entityType: 'Machine',
        entityId: machine.id,
        metadata: { machineName: machine.name, releasedLocks: released.count },
      });
    }

    return { machineId, releasedCount: released.count };
  }

  async regenerateQrToken(machineId: string, actorId: string) {
    const updated = await this.prisma.machine.update({
      where: { id: machineId },
      data: { qrToken: randomBytes(32).toString('hex') },
    });

    await this.audit.log({
      gymId: updated.gymId,
      actorType: AuditActorType.USER,
      actorId,
      action: 'MACHINE_QR_REGENERATED',
      entityType: 'Machine',
      entityId: updated.id,
      metadata: { machineName: updated.name },
    });

    return updated;
  }

  // Update operational status; auto-releases open locks when taken offline
  async updateStatus(
    machineId: string,
    status: MachineStatus,
    actorId?: string,
    notes?: string,
  ) {
    const now = new Date();

    const updated = await this.prisma.$transaction(async (tx) => {
      const machine = await tx.machine.update({
        where: { id: machineId },
        data: { status },
      });

      if (status !== MachineStatus.ACTIVE) {
        await tx.machineUsage.updateMany({
          where: { machineId, endedAt: null },
          data: { endedAt: now },
        });
      }

      return machine;
    });

    if (actorId) {
      await this.audit.log({
        gymId: updated.gymId,
        actorType: AuditActorType.USER,
        actorId,
        action: 'MACHINE_STATUS_UPDATED',
        entityType: 'Machine',
        entityId: updated.id,
        metadata: {
          machineName: updated.name,
          status,
          ...(notes ? { notes } : {}),
        },
      });
    }

    return updated;
  }
}
