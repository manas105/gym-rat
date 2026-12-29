import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  MembershipAccountStatus,
  MuscleGroup,
  SessionStatus,
} from '../generated/prisma/client';

@Injectable()
export class MeService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    const user = await this.prisma.user.findFirst({
      where: { id: userId, deletedAt: null },
      select: {
        id: true,
        name: true,
        email: true,
        currentStreak: true,
        longestStreak: true,
        lastWorkoutDate: true,
        gymMemberships: {
          where: { status: MembershipAccountStatus.ACTIVE },
          select: {
            id: true,
            gym: { select: { id: true, name: true } },
            memberProfiles: {
              where: { deletedAt: null },
              select: { id: true, branchId: true },
            },
          },
        },
      },
    });

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }

  async getExercises(userId: string, muscleGroup?: string) {
    if (
      muscleGroup &&
      !Object.values(MuscleGroup).includes(muscleGroup as MuscleGroup)
    ) {
      throw new BadRequestException(`Invalid muscleGroup: ${muscleGroup}`);
    }

    const memberships = await this.prisma.gymMembership.findMany({
      where: { userId, status: MembershipAccountStatus.ACTIVE },
      select: { gymId: true },
    });

    const gymIds = memberships.map((m) => m.gymId);

    return this.prisma.exercise.findMany({
      where: {
        ...(muscleGroup ? { muscleGroup: muscleGroup as MuscleGroup } : {}),
        OR: [
          { gymId: null },
          ...(gymIds.length ? [{ gymId: { in: gymIds } }] : []),
        ],
      },
      orderBy: [{ muscleGroup: 'asc' }, { name: 'asc' }],
    });
  }

  async getActiveSession(userId: string) {
    return this.prisma.personalWorkoutSession.findFirst({
      where: { userId, status: SessionStatus.IN_PROGRESS },
      orderBy: { startedAt: 'desc' },
      include: {
        logs: {
          orderBy: [{ createdAt: 'asc' }, { setNumber: 'asc' }],
        },
      },
    });
  }

  async startSession(userId: string, title?: string) {
    const existing = await this.getActiveSession(userId);
    if (existing) {
      return existing;
    }

    return this.prisma.personalWorkoutSession.create({
      data: {
        userId,
        title: title?.trim() || 'Freestyle Workout',
        status: SessionStatus.IN_PROGRESS,
      },
      include: {
        logs: {
          orderBy: [{ createdAt: 'asc' }, { setNumber: 'asc' }],
        },
      },
    });
  }

  async logSet(
    userId: string,
    sessionId: string,
    data: {
      exerciseId: string;
      weightKg?: number;
      repsCompleted?: number;
      durationSeconds?: number;
    },
  ) {
    const session = await this.prisma.personalWorkoutSession.findFirst({
      where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
      select: { id: true },
    });

    if (!session) {
      throw new NotFoundException('Active workout session not found');
    }

    const exercise = await this.prisma.exercise.findUnique({
      where: { id: data.exerciseId },
      select: { id: true, name: true },
    });

    if (!exercise) {
      throw new NotFoundException('Exercise not found');
    }

    return this.prisma.$transaction(async (tx) => {
      const existingCount = await tx.personalExerciseLog.count({
        where: { sessionId: session.id, exerciseId: exercise.id },
      });

      return tx.personalExerciseLog.create({
        data: {
          sessionId: session.id,
          exerciseId: exercise.id,
          exerciseNameSnapshot: exercise.name,
          setNumber: existingCount + 1,
          weightKg: data.weightKg ?? null,
          repsCompleted: data.repsCompleted ?? null,
          durationSeconds: data.durationSeconds ?? null,
        },
      });
    });
  }

  async completeSession(userId: string, sessionId: string) {
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const session = await tx.personalWorkoutSession.findFirst({
        where: { id: sessionId, userId, status: SessionStatus.IN_PROGRESS },
      });

      if (!session) {
        throw new NotFoundException('Active workout session not found');
      }

      const user = await tx.user.findUnique({
        where: { id: userId },
        select: {
          currentStreak: true,
          longestStreak: true,
          lastWorkoutDate: true,
        },
      });

      if (!user) {
        throw new NotFoundException('User not found');
      }

      const updatedSession = await tx.personalWorkoutSession.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.COMPLETED,
          endedAt: now,
        },
        include: {
          logs: {
            orderBy: [{ createdAt: 'asc' }, { setNumber: 'asc' }],
          },
        },
      });

      const todayStr = now.toISOString().slice(0, 10);
      const lastStr = user.lastWorkoutDate
        ? user.lastWorkoutDate.toISOString().slice(0, 10)
        : null;

      let nextStreak = user.currentStreak;
      if (lastStr !== todayStr) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().slice(0, 10);
        nextStreak = lastStr === yesterdayStr ? nextStreak + 1 : 1;
      }

      const longestStreak = Math.max(user.longestStreak, nextStreak);

      await tx.user.update({
        where: { id: userId },
        data: {
          currentStreak: nextStreak,
          longestStreak,
          lastWorkoutDate: now,
        },
      });

      return {
        session: updatedSession,
        streak: { currentStreak: nextStreak, longestStreak },
      };
    });
  }

  async getProgress(userId: string) {
    const [user, completedSessions, weightedLogs] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: { currentStreak: true, longestStreak: true },
      }),
      this.prisma.personalWorkoutSession.findMany({
        where: { userId, status: SessionStatus.COMPLETED },
        orderBy: [{ endedAt: 'desc' }, { startedAt: 'desc' }],
        include: {
          logs: {
            select: { weightKg: true, repsCompleted: true },
          },
        },
      }),
      this.prisma.personalExerciseLog.findMany({
        where: {
          weightKg: { not: null },
          session: { userId, status: SessionStatus.COMPLETED },
        },
        select: {
          exerciseNameSnapshot: true,
          weightKg: true,
          repsCompleted: true,
          createdAt: true,
        },
      }),
    ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const prMap = new Map<
      string,
      {
        exerciseName: string;
        maxWeightKg: number;
        reps: number | null;
        achievedAt: Date;
      }
    >();

    for (const log of weightedLogs) {
      const weight = Number(log.weightKg);
      if (!Number.isFinite(weight)) continue;

      const existing = prMap.get(log.exerciseNameSnapshot);
      const isBetter =
        !existing ||
        weight > existing.maxWeightKg ||
        (weight === existing.maxWeightKg &&
          (log.repsCompleted ?? 0) > (existing.reps ?? 0));

      if (isBetter) {
        prMap.set(log.exerciseNameSnapshot, {
          exerciseName: log.exerciseNameSnapshot,
          maxWeightKg: weight,
          reps: log.repsCompleted,
          achievedAt: log.createdAt,
        });
      }
    }

    const personalRecords = Array.from(prMap.values()).sort(
      (a, b) => b.maxWeightKg - a.maxWeightKg,
    );

    const recentSessions = completedSessions.slice(0, 10).map((s) => {
      const totalVolumeKg = s.logs.reduce((sum, log) => {
        const weight = log.weightKg ? Number(log.weightKg) : 0;
        const reps = log.repsCompleted ?? 0;
        return sum + weight * reps;
      }, 0);

      return {
        id: s.id,
        title: s.title,
        startedAt: s.startedAt,
        endedAt: s.endedAt,
        totalSets: s.logs.length,
        totalVolumeKg: Number(totalVolumeKg.toFixed(2)),
      };
    });

    return {
      streak: {
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
      },
      totalWorkouts: completedSessions.length,
      personalRecords,
      recentSessions,
    };
  }
}
