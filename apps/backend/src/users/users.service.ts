import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { GymRole, MembershipAccountStatus, UserStatus, SessionStatus } from '../generated/prisma/client';

export type BranchUserType = 'TRAINER' | 'MEMBER';

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) { }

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

  // 1. Branch-wide client roster with streaks, active plan, and 7-day activity
  async getBranchClientsProgress(branchId: string) {
    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

    const members = await this.prisma.memberProfile.findMany({
      where: { branchId, deletedAt: null },
      include: {
        gymMembership: {
          select: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        workoutPlans: {
          where: { isActive: true },
          select: { id: true, name: true },
          take: 1,
        },
        sessions: {
          where: { status: { in: [SessionStatus.COMPLETED, SessionStatus.IN_PROGRESS] } },
          orderBy: { startedAt: 'desc' },
          select: { id: true, status: true, startedAt: true },
          take: 30,
        },
      },
      orderBy: { joinedAt: 'desc' },
    });

    const clients = members.map((m) => {
      const completed = m.sessions.filter((s) => s.status === SessionStatus.COMPLETED);
      const inProgress = m.sessions.some((s) => s.status === SessionStatus.IN_PROGRESS);
      const sessionsLast7Days = completed.filter(
        (s) => s.startedAt >= sevenDaysAgo,
      ).length;

      const lastActivity = m.lastWorkoutDate ?? completed[0]?.startedAt ?? null;
      const daysSinceLastWorkout = lastActivity
        ? Math.floor((Date.now() - lastActivity.getTime()) / (1000 * 60 * 60 * 24))
        : null;

      return {
        memberId: m.id,
        name: m.gymMembership.user.name,
        email: m.gymMembership.user.email,
        activePlan: m.workoutPlans[0] ?? null,
        currentStreak: m.currentStreak,
        longestStreak: m.longestStreak,
        lastWorkoutDate: lastActivity,
        daysSinceLastWorkout,
        isWorkingOutNow: inProgress,
        sessionsLast7Days,
        totalCompletedSessions: completed.length,
      };
    });

    return {
      summary: {
        totalClients: clients.length,
        trainedLast7Days: clients.filter((c) => c.sessionsLast7Days > 0).length,
        activeStreaks: clients.filter((c) => c.currentStreak > 0).length,
        inactive7PlusDays: clients.filter(
          (c) => c.daysSinceLastWorkout === null || c.daysSinceLastWorkout >= 7,
        ).length,
      },
      clients,
    };
  }

  // 2. Single client deep-dive: PRs + recent sessions with set-by-set logs
  async getClientProgressDetail(branchId: string, memberId: string) {
    const member = await this.prisma.memberProfile.findFirst({
      where: { id: memberId, branchId, deletedAt: null },
      include: {
        gymMembership: {
          select: {
            user: { select: { id: true, name: true, email: true } },
          },
        },
        workoutPlans: {
          where: { isActive: true },
          select: { id: true, name: true },
          take: 1,
        },
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found in this branch');
    }

    const sessions = await this.prisma.workoutSession.findMany({
      where: { memberId, branchId, status: SessionStatus.COMPLETED },
      orderBy: { startedAt: 'desc' },
      take: 12,
      include: {
        workoutDay: { select: { name: true } },
        exerciseLogs: {
          orderBy: [{ loggedAt: 'asc' }, { setNumber: 'asc' }],
          select: {
            id: true,
            exerciseId: true,
            exerciseNameSnapshot: true,
            setNumber: true,
            weightKg: true,
            repsCompleted: true,
            loggedAt: true,
          },
        },
      },
    });

    // Compute heaviest weight PR per exercise across recent logged sets
    const prMap = new Map<
      string,
      { exerciseName: string; maxWeightKg: number; reps: number | null; achievedAt: Date }
    >();

    for (const session of sessions) {
      for (const log of session.exerciseLogs) {
        const weight = Number(log.weightKg ?? 0);
        if (weight <= 0) continue;
        const existing = prMap.get(log.exerciseId);
        if (!existing || weight > existing.maxWeightKg) {
          prMap.set(log.exerciseId, {
            exerciseName: log.exerciseNameSnapshot,
            maxWeightKg: weight,
            reps: log.repsCompleted,
            achievedAt: log.loggedAt,
          });
        }
      }
    }

    return {
      member: {
        memberId: member.id,
        name: member.gymMembership.user.name,
        email: member.gymMembership.user.email,
        currentStreak: member.currentStreak,
        longestStreak: member.longestStreak,
        lastWorkoutDate: member.lastWorkoutDate,
        activePlan: member.workoutPlans[0] ?? null,
      },
      personalRecords: Array.from(prMap.values()).sort(
        (a, b) => b.maxWeightKg - a.maxWeightKg,
      ),
      recentSessions: sessions.map((s) => ({
        id: s.id,
        dayName: s.workoutDay?.name ?? 'Freestyle Session',
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        totalSets: s.exerciseLogs.length,
        totalVolumeKg: Math.round(
          s.exerciseLogs.reduce(
            (sum, l) => sum + Number(l.weightKg ?? 0) * (l.repsCompleted ?? 0),
            0,
          ),
        ),
        logs: s.exerciseLogs.map((l) => ({
          id: l.id,
          exerciseName: l.exerciseNameSnapshot,
          setNumber: l.setNumber,
          weightKg: l.weightKg ? Number(l.weightKg) : null,
          repsCompleted: l.repsCompleted,
        })),
      })),
    };
  }
}