import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import {
  AuditActorType,
  FeeStatus,
  GymRole,
  MemberMembershipStatus,
  MembershipAccountStatus,
  PaymentTransactionStatus,
  UserStatus,
} from '../generated/prisma/client';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class OwnerService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async getGymOverview(gymId: string) {
    const gym = await this.prisma.gym.findFirst({
      where: { id: gymId, deletedAt: null },
      include: {
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        branches: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'asc' },
          include: {
            _count: {
              select: {
                members: { where: { deletedAt: null } },
                machines: true,
                trainerAssignments: { where: { isActive: true } },
              },
            },
          },
        },
      },
    });

    if (!gym) {
      throw new NotFoundException('Gym not found');
    }

    const [
      activeMemberships,
      totalTrainers,
      machinesInUse,
      payments,
      openInvoices,
    ] = await Promise.all([
      this.prisma.memberMembership.count({
        where: {
          branchId: { in: gym.branches.map((b) => b.id) },
          status: MemberMembershipStatus.ACTIVE,
        },
      }),
      this.prisma.trainerBranchAssignment.count({
        where: { gymId, isActive: true },
      }),
      this.prisma.machineUsage.count({
        where: {
          endedAt: null,
          machine: { gymId },
        },
      }),
      this.prisma.payment.findMany({
        where: {
          status: PaymentTransactionStatus.SUCCEEDED,
          memberFee: { gymId },
        },
        select: {
          amount: true,
          memberFee: { select: { branchId: true } },
        },
      }),
      this.prisma.memberFee.findMany({
        where: {
          gymId,
          status: { in: [FeeStatus.PENDING, FeeStatus.PARTIALLY_PAID, FeeStatus.OVERDUE] },
        },
        select: {
          branchId: true,
          amountDue: true,
          amountPaid: true,
        },
      }),
    ]);

    const revByBranch = new Map<string, number>();
    let totalRevenue = 0;
    for (const p of payments) {
      const amt = Number(p.amount);
      totalRevenue += amt;
      revByBranch.set(
        p.memberFee.branchId,
        (revByBranch.get(p.memberFee.branchId) ?? 0) + amt,
      );
    }

    const dueByBranch = new Map<string, number>();
    let totalOutstanding = 0;
    for (const inv of openInvoices) {
      const due = Math.max(0, Number(inv.amountDue) - Number(inv.amountPaid));
      totalOutstanding += due;
      dueByBranch.set(
        inv.branchId,
        (dueByBranch.get(inv.branchId) ?? 0) + due,
      );
    }

    const totalMembers = gym.branches.reduce(
      (sum, b) => sum + b._count.members,
      0,
    );
    const totalMachines = gym.branches.reduce(
      (sum, b) => sum + b._count.machines,
      0,
    );

    const sub = gym.subscriptions[0] ?? null;

    return {
      gym: {
        id: gym.id,
        name: gym.name,
        slug: gym.slug,
        currency: gym.currency,
        operationalStatus: gym.operationalStatus,
      },
      subscription: sub
        ? {
            id: sub.id,
            tier: sub.tier,
            status: sub.status,
            maxBranches: sub.maxBranches,
            maxMembers: sub.maxMembers,
            endsAt: sub.endsAt,
            trialEndsAt: sub.trialEndsAt,
          }
        : null,
      stats: {
        branchCount: gym.branches.length,
        totalMembers,
        activeMemberships,
        totalTrainers,
        totalMachines,
        machinesInUse,
        revenueCollected: Number(totalRevenue.toFixed(2)),
        outstandingDue: Number(totalOutstanding.toFixed(2)),
      },
      branches: gym.branches.map((b) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        address: b.address,
        phone: b.phone,
        timezone: b.timezone,
        capacity: b.capacity,
        isActive: b.isActive,
        memberCount: b._count.members,
        machineCount: b._count.machines,
        trainerCount: b._count.trainerAssignments,
        revenueCollected: Number((revByBranch.get(b.id) ?? 0).toFixed(2)),
        outstandingDue: Number((dueByBranch.get(b.id) ?? 0).toFixed(2)),
      })),
    };
  }

  async createBranch(
    gymId: string,
    actorId: string,
    data: {
      name: string;
      address?: string;
      city?: string;
      phone?: string;
      timezone?: string;
      capacity?: number;
    },
  ) {
    const name = data?.name?.trim();
    if (!name) {
      throw new BadRequestException('Branch name is required');
    }

    const [branchCount, sub] = await Promise.all([
      this.prisma.branch.count({ where: { gymId, deletedAt: null } }),
      this.prisma.gymSubscription.findFirst({
        where: { gymId },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    if (sub && branchCount >= sub.maxBranches) {
      throw new BadRequestException(
        `Branch limit reached (${sub.maxBranches} on ${sub.tier} plan). Upgrade your plan to add more branches.`,
      );
    }

    const branch = await this.prisma.branch.create({
      data: {
        gymId,
        name,
        address: data.address?.trim() || null,
        city: data.city?.trim() || null,
        phone: data.phone?.trim() || null,
        timezone: data.timezone?.trim() || 'Asia/Kolkata',
        capacity:
          data.capacity && Number.isInteger(data.capacity) && data.capacity > 0
            ? data.capacity
            : null,
      },
    });

    await this.audit.log({
      gymId,
      actorType: AuditActorType.USER,
      actorId,
      action: 'BRANCH_CREATED',
      entityType: 'Branch',
      entityId: branch.id,
      metadata: { name: branch.name, city: branch.city },
    });

    return branch;
  }

  async updateBranch(
    gymId: string,
    branchId: string,
    actorId: string,
    data: {
      name?: string;
      address?: string | null;
      city?: string | null;
      phone?: string | null;
      timezone?: string;
      capacity?: number | null;
      isActive?: boolean;
    },
  ) {
    const existing = await this.prisma.branch.findFirst({
      where: { id: branchId, gymId, deletedAt: null },
    });
    if (!existing) {
      throw new NotFoundException('Branch not found in this gym');
    }

    const updated = await this.prisma.branch.update({
      where: { id: branchId },
      data: {
        ...(data.name !== undefined ? { name: data.name.trim() } : {}),
        ...(data.address !== undefined ? { address: data.address?.trim() || null } : {}),
        ...(data.city !== undefined ? { city: data.city?.trim() || null } : {}),
        ...(data.phone !== undefined ? { phone: data.phone?.trim() || null } : {}),
        ...(data.timezone !== undefined ? { timezone: data.timezone.trim() } : {}),
        ...(data.capacity !== undefined ? { capacity: data.capacity } : {}),
        ...(data.isActive !== undefined ? { isActive: data.isActive } : {}),
      },
    });

    await this.audit.log({
      gymId,
      actorType: AuditActorType.USER,
      actorId,
      action: 'BRANCH_UPDATED',
      entityType: 'Branch',
      entityId: branchId,
      metadata: { name: updated.name, isActive: updated.isActive },
    });

    return updated;
  }

  async getGymStaff(gymId: string) {
    const memberships = await this.prisma.gymMembership.findMany({
      where: {
        gymId,
        status: MembershipAccountStatus.ACTIVE,
        roles: { some: {} },
      },
      include: {
        user: { select: { id: true, name: true, email: true, status: true } },
        roles: {
          include: {
            branch: { select: { id: true, name: true } },
          },
        },
        trainerAssignments: {
          where: { isActive: true },
          include: {
            branch: { select: { id: true, name: true } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return memberships.map((m) => ({
      membershipId: m.id,
      userId: m.user.id,
      name: m.user.name,
      email: m.user.email,
      status: m.user.status,
      roles: m.roles.map((r) => ({
        role: r.role,
        branchId: r.branchId,
        branchName: r.branch?.name ?? null,
      })),
      trainerBranches: m.trainerAssignments.map((a) => ({
        branchId: a.branch.id,
        branchName: a.branch.name,
      })),
    }));
  }

  async addStaff(
    gymId: string,
    actorId: string,
    data: {
      name: string;
      email: string;
      password?: string;
      role: 'MANAGER' | 'TRAINER';
      branchId?: string;
    },
  ) {
    const name = data?.name?.trim() ?? '';
    const email = data?.email?.trim().toLowerCase() ?? '';
    const role = data?.role;

    if (!name || name.length < 2) {
      throw new BadRequestException('Name must be at least 2 characters');
    }
    if (!EMAIL_RE.test(email)) {
      throw new BadRequestException('Please provide a valid email address');
    }
    if (role !== 'MANAGER' && role !== 'TRAINER') {
      throw new BadRequestException('Role must be MANAGER or TRAINER');
    }
    if (role === 'TRAINER' && !data.branchId) {
      throw new BadRequestException('A branch is required for trainers');
    }

    if (data.branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: data.branchId, gymId, deletedAt: null },
        select: { id: true },
      });
      if (!branch) {
        throw new NotFoundException('Branch not found in this gym');
      }
    }

    const existingUser = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
    });

    let passwordHash: string | null = null;
    if (!existingUser) {
      if (!data.password || data.password.length < 8) {
        throw new BadRequestException(
          'Initial password (min 8 characters) is required for a new user',
        );
      }
      passwordHash = await bcrypt.hash(data.password, 12);
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const user =
        existingUser ??
        (await tx.user.create({
          data: {
            name,
            email,
            passwordHash: passwordHash!,
            status: UserStatus.ACTIVE,
          },
        }));

      let membership = await tx.gymMembership.findFirst({
        where: {
          userId: user.id,
          gymId,
          status: { not: MembershipAccountStatus.REVOKED },
        },
      });

      if (!membership) {
        membership = await tx.gymMembership.create({
          data: {
            userId: user.id,
            gymId,
            status: MembershipAccountStatus.ACTIVE,
          },
        });
      }

      if (role === 'MANAGER') {
        const scopedBranchId = data.branchId || null;
        const existingRole = await tx.gymMembershipRole.findFirst({
          where: {
            membershipId: membership.id,
            role: GymRole.MANAGER,
            branchId: scopedBranchId,
          },
        });
        if (!existingRole) {
          await tx.gymMembershipRole.create({
            data: {
              membershipId: membership.id,
              gymId,
              role: GymRole.MANAGER,
              branchId: scopedBranchId,
            },
          });
        } else {
          throw new ConflictException(
            'User already has MANAGER role for this scope',
          );
        }
      } else {
        const existingRole = await tx.gymMembershipRole.findFirst({
          where: {
            membershipId: membership.id,
            role: GymRole.TRAINER,
            branchId: null,
          },
        });
        if (!existingRole) {
          await tx.gymMembershipRole.create({
            data: {
              membershipId: membership.id,
              gymId,
              role: GymRole.TRAINER,
              branchId: null,
            },
          });
        }

        const existingProfile = await tx.trainerProfile.findUnique({
          where: { gymMembershipId: membership.id },
        });
        if (!existingProfile) {
          await tx.trainerProfile.create({
            data: {
              gymMembershipId: membership.id,
              gymId,
            },
          });
        }

        const existingAssignment = await tx.trainerBranchAssignment.findFirst({
          where: {
            gymMembershipId: membership.id,
            branchId: data.branchId!,
          },
        });
        if (!existingAssignment) {
          await tx.trainerBranchAssignment.create({
            data: {
              gymMembershipId: membership.id,
              branchId: data.branchId!,
              gymId,
              isActive: true,
            },
          });
        } else if (!existingAssignment.isActive) {
          await tx.trainerBranchAssignment.update({
            where: { id: existingAssignment.id },
            data: { isActive: true },
          });
        }
      }

      return {
        userId: user.id,
        name: user.name,
        email: user.email,
        role,
        branchId: data.branchId ?? null,
      };
    });

    await this.audit.log({
      gymId,
      actorType: AuditActorType.USER,
      actorId,
      action: 'STAFF_ADDED',
      entityType: 'GymMembership',
      entityId: result.userId,
      metadata: { email: result.email, role, branchId: result.branchId },
    });

    return result;
  }
}
