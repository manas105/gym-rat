import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BranchesService {
  constructor(private prisma: PrismaService) {}

  async createBranch(
    gymId: string,
    data: { name: string; address?: string; city?: string; timezone?: string },
  ) {
    return this.prisma.branch.create({
      data: {
        gymId,
        name: data.name.trim(),
        address: data.address,
        city: data.city,
        timezone: data.timezone || 'Asia/Kolkata',
      },
    });
  }

  async getGymBranches(gymId: string) {
    return this.prisma.branch.findMany({
      where: { gymId, deletedAt: null },
      orderBy: { createdAt: 'asc' },
    });
  }

  async getBranchById(gymId: string, branchId: string) {
    return this.prisma.branch.findFirst({
      where: { id: branchId, gymId, deletedAt: null },
    });
  }
}