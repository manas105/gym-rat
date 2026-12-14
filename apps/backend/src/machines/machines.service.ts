import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { MachineStatus, MuscleGroup } from '../generated/prisma/client';

@Injectable()
export class MachinesService {
  constructor(private prisma: PrismaService) {}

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

    return this.prisma.machine.createMany({
      data: machinesToCreate,
    });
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

    // Derive live floor status without duplicating IN_USE in the database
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

  async updateStatus(machineId: string, status: MachineStatus) {
    return this.prisma.machine.update({
      where: { id: machineId },
      data: { status },
    });
  }
}