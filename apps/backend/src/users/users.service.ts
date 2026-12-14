import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { GymRole, MembershipAccountStatus, UserStatus } from '../generated/prisma/client';

export type BranchUserType = 'TRAINER' | 'MEMBER';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async addUserToBranch(
    branchId: string,
    data: { name: string; email: string; type: BranchUserType },
  ) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, deletedAt: null },
      select: { id: true, gymId: true },
    });

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    const normalizedEmail = data.email.trim().toLowerCase();

    return this.prisma.$transaction(async (tx) => {
      // 1. Find or create central User
      let user = await tx.user.findFirst({
        where: { email: normalizedEmail, deletedAt: null },
      });

      if (!user) {
        user = await tx.user.create({
          data: {
            email: normalizedEmail,
            name: data.name.trim(),
            // Placeholder until Auth/Invitation password setup is wired
            passwordHash: randomBytes(32).toString('hex'),
            status: UserStatus.ACTIVE,
          },
        });
      }

      // 2. Find or create active GymMembership
      let membership = await tx.gymMembership.findFirst({
        where: {
          userId: user.id,
          gymId: branch.gymId,
          status: { not: MembershipAccountStatus.REVOKED },
        },
      });

      if (!membership) {
        membership = await tx.gymMembership.create({
          data: {
            userId: user.id,
            gymId: branch.gymId,
            status: MembershipAccountStatus.ACTIVE,
          },
        });
      }

      // 3. Assign role & branch profile
      if (data.type === 'TRAINER') {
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
              gymId: branch.gymId,
              role: GymRole.TRAINER,
              branchId: null, // Required by chk_branch_scope_manager_only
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
              gymId: branch.gymId,
            },
          });
        }

        const existingAssignment = await tx.trainerBranchAssignment.findFirst({
          where: {
            gymMembershipId: membership.id,
            branchId: branch.id,
            isActive: true,
          },
        });

        if (!existingAssignment) {
          await tx.trainerBranchAssignment.create({
            data: {
              gymMembershipId: membership.id,
              branchId: branch.id,
              gymId: branch.gymId,
              isActive: true,
            },
          });
        }
      } else {
        const existingMember = await tx.memberProfile.findFirst({
          where: {
            gymMembershipId: membership.id,
            branchId: branch.id,
            deletedAt: null,
          },
        });

        if (!existingMember) {
          await tx.memberProfile.create({
            data: {
              gymMembershipId: membership.id,
              branchId: branch.id,
              gymId: branch.gymId,
            },
          });
        }
      }

      return {
        id: user.id,
        name: user.name,
        email: user.email,
        type: data.type,
        branchId: branch.id,
      };
    });
  }

  async getBranchUsers(branchId: string, type?: BranchUserType) {
    const [trainers, members] = await Promise.all([
      !type || type === 'TRAINER'
        ? this.prisma.trainerBranchAssignment.findMany({
            where: { branchId, isActive: true },
            include: {
              gymMembership: {
                include: {
                  user: { select: { id: true, name: true, email: true } },
                },
              },
            },
          })
        : [],
      !type || type === 'MEMBER'
        ? this.prisma.memberProfile.findMany({
            where: { branchId, deletedAt: null },
            include: {
              gymMembership: {
                include: {
                  user: { select: { id: true, name: true, email: true } },
                },
              },
            },
          })
        : [],
    ]);

    return [
      ...trainers.map((t) => ({
        id: t.gymMembership.user.id,
        profileId: t.id,
        name: t.gymMembership.user.name,
        email: t.gymMembership.user.email,
        type: 'TRAINER' as const,
      })),
      ...members.map((m) => ({
        id: m.gymMembership.user.id,
        profileId: m.id,
        name: m.gymMembership.user.name,
        email: m.gymMembership.user.email,
        type: 'MEMBER' as const,
      })),
    ];
  }
}