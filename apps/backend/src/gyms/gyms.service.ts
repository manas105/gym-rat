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
  GymOperationalStatus,
  GymRole,
  MembershipAccountStatus,
  Prisma,
  SubscriptionStatus,
  SubscriptionTier,
  UserStatus,
} from '../generated/prisma/client';

const TIER_LIMITS: Record<
  SubscriptionTier,
  { maxBranches: number; maxMembers: number }
> = {
  BASIC: { maxBranches: 1, maxMembers: 200 },
  PRO: { maxBranches: 5, maxMembers: 1000 },
  ENTERPRISE: { maxBranches: 50, maxMembers: 10000 },
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class GymsService {
  constructor(
    private prisma: PrismaService,
    private audit: AuditService,
  ) {}

  async getPlatformOverview() {
    const [
      totalGyms,
      activeGyms,
      suspendedGyms,
      trialingGyms,
      totalBranches,
      totalMembers,
      totalUsers,
    ] = await Promise.all([
      this.prisma.gym.count({ where: { deletedAt: null } }),
      this.prisma.gym.count({
        where: { deletedAt: null, operationalStatus: GymOperationalStatus.ACTIVE },
      }),
      this.prisma.gym.count({
        where: {
          deletedAt: null,
          operationalStatus: GymOperationalStatus.SUSPENDED,
        },
      }),
      this.prisma.gymSubscription.count({
        where: { status: SubscriptionStatus.TRIALING },
      }),
      this.prisma.branch.count({ where: { deletedAt: null } }),
      this.prisma.memberProfile.count({ where: { deletedAt: null } }),
      this.prisma.user.count({ where: { deletedAt: null } }),
    ]);

    return {
      totalGyms,
      activeGyms,
      suspendedGyms,
      trialingGyms,
      totalBranches,
      totalMembers,
      totalUsers,
    };
  }

  async createGym(
    data: {
      name: string;
      slug: string;
      tier?: SubscriptionTier;
      defaultBranchName?: string;
      trialDays?: number;
      ownerName?: string;
      ownerEmail?: string;
      ownerPassword?: string;
    },
    actorId: string,
  ) {
    const name = data?.name?.trim() ?? '';
    const slug = data?.slug?.trim().toLowerCase() ?? '';
    if (!name || !slug) {
      throw new BadRequestException('Gym name and slug are required');
    }

    const tier = data.tier ?? SubscriptionTier.PRO;
    const limits = TIER_LIMITS[tier] ?? TIER_LIMITS.PRO;
    const trialDays =
      Number.isInteger(data.trialDays) && (data.trialDays as number) > 0
        ? (data.trialDays as number)
        : 14;
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + trialDays);

    const ownerEmail = data.ownerEmail?.trim().toLowerCase();
    const ownerName = data.ownerName?.trim();
    const ownerPassword = data.ownerPassword;

    if (ownerEmail || ownerName || ownerPassword) {
      if (!ownerEmail || !EMAIL_RE.test(ownerEmail)) {
        throw new BadRequestException('Please provide a valid owner email');
      }
      if (!ownerName) {
        throw new BadRequestException('Owner name is required when assigning an owner');
      }
    }

    const passwordHash =
      ownerPassword && ownerPassword.length >= 8
        ? await bcrypt.hash(ownerPassword, 12)
        : null;

    if (ownerPassword && !passwordHash) {
      throw new BadRequestException('Owner password must be at least 8 characters');
    }

    let created;
    try {
      created = await this.prisma.$transaction(async (tx) => {
        const gym = await tx.gym.create({
          data: {
            name,
            slug,
            subscriptions: {
              create: {
                tier,
                price: 0,
                maxBranches: limits.maxBranches,
                maxMembers: limits.maxMembers,
                endsAt: trialEnd,
                trialEndsAt: trialEnd,
              },
            },
            branches: {
              create: {
                name: data.defaultBranchName?.trim() || 'Main Branch',
              },
            },
          },
          include: {
            branches: true,
            subscriptions: true,
          },
        });

        let assignedOwner: { id: string; name: string; email: string } | null =
          null;

        if (ownerEmail && ownerName) {
          let ownerUser = await tx.user.findFirst({
            where: { email: ownerEmail, deletedAt: null },
          });

          if (!ownerUser) {
            if (!passwordHash) {
              throw new BadRequestException(
                'Owner password (min 8 chars) is required for a new user account',
              );
            }
            ownerUser = await tx.user.create({
              data: {
                name: ownerName,
                email: ownerEmail,
                passwordHash,
                status: UserStatus.ACTIVE,
              },
            });
          }

          const membership = await tx.gymMembership.create({
            data: {
              userId: ownerUser.id,
              gymId: gym.id,
              status: MembershipAccountStatus.ACTIVE,
            },
          });

          await tx.gymMembershipRole.create({
            data: {
              membershipId: membership.id,
              gymId: gym.id,
              role: GymRole.OWNER,
              branchId: null,
            },
          });

          assignedOwner = {
            id: ownerUser.id,
            name: ownerUser.name,
            email: ownerUser.email,
          };
        }

        return { ...gym, owner: assignedOwner };
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(`A gym with slug "${slug}" already exists`);
      }
      throw error;
    }

    await this.audit.log({
      gymId: created.id,
      actorType: AuditActorType.USER,
      actorId,
      action: 'GYM_PROVISIONED',
      entityType: 'Gym',
      entityId: created.id,
      metadata: {
        name: created.name,
        slug: created.slug,
        tier,
        trialDays,
        ownerEmail: ownerEmail ?? null,
      },
    });

    return created;
  }

  async getAllGyms() {
    const gyms = await this.prisma.gym.findMany({
      where: { deletedAt: null },
      include: {
        branches: { where: { deletedAt: null }, orderBy: { createdAt: 'asc' } },
        subscriptions: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
        _count: {
          select: {
            memberships: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return gyms;
  }

  async updateGymStatus(
    gymId: string,
    status: GymOperationalStatus,
    actorId: string,
  ) {
    if (!Object.values(GymOperationalStatus).includes(status)) {
      throw new BadRequestException('Invalid operational status');
    }

    const existing = await this.prisma.gym.findFirst({
      where: { id: gymId, deletedAt: null },
      select: { id: true, name: true, operationalStatus: true },
    });
    if (!existing) {
      throw new NotFoundException('Gym not found');
    }

    const updated = await this.prisma.gym.update({
      where: { id: gymId },
      data: { operationalStatus: status },
    });

    await this.audit.log({
      gymId,
      actorType: AuditActorType.USER,
      actorId,
      action: 'GYM_STATUS_UPDATED',
      entityType: 'Gym',
      entityId: gymId,
      metadata: {
        previousStatus: existing.operationalStatus,
        nextStatus: status,
      },
    });

    return updated;
  }

  async updateGymSubscription(
    gymId: string,
    data: {
      tier?: SubscriptionTier;
      status?: SubscriptionStatus;
      maxBranches?: number;
      maxMembers?: number;
      extendTrialDays?: number;
    },
    actorId: string,
  ) {
    const sub = await this.prisma.gymSubscription.findFirst({
      where: { gymId },
      orderBy: { createdAt: 'desc' },
    });

    if (!sub) {
      throw new NotFoundException('Subscription not found for this gym');
    }

    const nextTier = data.tier ?? sub.tier;
    const defaultLimits = TIER_LIMITS[nextTier] ?? TIER_LIMITS.PRO;
    const updateData: Prisma.GymSubscriptionUpdateInput = {};

    if (data.tier) {
      updateData.tier = data.tier;
      updateData.maxBranches = data.maxBranches ?? defaultLimits.maxBranches;
      updateData.maxMembers = data.maxMembers ?? defaultLimits.maxMembers;
    } else {
      if (data.maxBranches !== undefined) updateData.maxBranches = data.maxBranches;
      if (data.maxMembers !== undefined) updateData.maxMembers = data.maxMembers;
    }

    if (data.status) {
      updateData.status = data.status;
    }

    if (data.extendTrialDays && data.extendTrialDays > 0) {
      const base = sub.endsAt > new Date() ? new Date(sub.endsAt) : new Date();
      base.setDate(base.getDate() + data.extendTrialDays);
      updateData.endsAt = base;
      updateData.trialEndsAt = base;
    }

    const updated = await this.prisma.gymSubscription.update({
      where: { id: sub.id },
      data: updateData,
    });

    await this.audit.log({
      gymId,
      actorType: AuditActorType.USER,
      actorId,
      action: 'GYM_SUBSCRIPTION_UPDATED',
      entityType: 'GymSubscription',
      entityId: sub.id,
      metadata: data as Prisma.InputJsonValue,
    });

    return updated;
  }

  async getAuditLogs(gymId?: string, limit = 100) {
    const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
    return this.prisma.auditLog.findMany({
      where: gymId ? { gymId } : undefined,
      include: {
        gym: { select: { name: true, slug: true } },
        actor: { select: { name: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
      take: safeLimit,
    });
  }
}