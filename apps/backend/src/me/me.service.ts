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
import { STARTER_ROUTINE_TEMPLATES } from './routine-templates';

const ALLOWED_SET_TYPES = new Set(['WORKING', 'WARMUP', 'DROP', 'FAILURE']);
const ALLOWED_UNITS = new Set(['kg', 'lb']);
const ALLOWED_GOALS = new Set(['strength', 'muscle', 'lean', 'consistency']);

function estimate1RM(weightKg: number, reps: number | null): number {
  if (!Number.isFinite(weightKg) || weightKg <= 0) return 0;
  const r = reps && reps > 0 ? reps : 1;
  if (r === 1) return Number(weightKg.toFixed(1));
  return Number((weightKg * (1 + r / 30)).toFixed(1));
}

function getMondayStart(now: Date): Date {
  const d = new Date(now);
  const day = d.getUTCDay(); // 0 = Sun
  const diff = day === 0 ? 6 : day - 1;
  d.setUTCHours(0, 0, 0, 0);
  d.setUTCDate(d.getUTCDate() - diff);
  return d;
}

@Injectable()
export class MeService {
  constructor(private prisma: PrismaService) {}

  async getProfile(userId: string) {
    const mondayStart = getMondayStart(new Date());

    const [user, weekSessions] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: {
          id: true,
          name: true,
          email: true,
          currentStreak: true,
          longestStreak: true,
          lastWorkoutDate: true,
          weightUnit: true,
          defaultRestSeconds: true,
          weeklyGoalDays: true,
          fitnessGoal: true,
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
      }),
      this.prisma.personalWorkoutSession.findMany({
        where: {
          userId,
          status: SessionStatus.COMPLETED,
          startedAt: { gte: mondayStart },
        },
        select: { startedAt: true },
      }),
    ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const trainedDaysThisWeek = Array.from(
      new Set(weekSessions.map((s) => s.startedAt.toISOString().slice(0, 10))),
    ).sort();

    return {
      ...user,
      trainedDaysThisWeek,
    };
  }

  async updatePreferences(
    userId: string,
    data: {
      name?: string;
      weightUnit?: string;
      defaultRestSeconds?: number;
      weeklyGoalDays?: number;
      fitnessGoal?: string | null;
    },
  ) {
    if (data.weightUnit !== undefined && !ALLOWED_UNITS.has(data.weightUnit)) {
      throw new BadRequestException('weightUnit must be "kg" or "lb"');
    }

    if (
      data.defaultRestSeconds !== undefined &&
      (!Number.isInteger(data.defaultRestSeconds) ||
        data.defaultRestSeconds < 15 ||
        data.defaultRestSeconds > 600)
    ) {
      throw new BadRequestException(
        'defaultRestSeconds must be an integer between 15 and 600',
      );
    }

    if (
      data.weeklyGoalDays !== undefined &&
      (!Number.isInteger(data.weeklyGoalDays) ||
        data.weeklyGoalDays < 1 ||
        data.weeklyGoalDays > 7)
    ) {
      throw new BadRequestException(
        'weeklyGoalDays must be an integer between 1 and 7',
      );
    }

    if (
      data.fitnessGoal !== undefined &&
      data.fitnessGoal !== null &&
      !ALLOWED_GOALS.has(data.fitnessGoal)
    ) {
      throw new BadRequestException('Invalid fitnessGoal');
    }

    return this.prisma.user.update({
      where: { id: userId },
      data: {
        ...(data.name?.trim() ? { name: data.name.trim() } : {}),
        ...(data.weightUnit !== undefined
          ? { weightUnit: data.weightUnit }
          : {}),
        ...(data.defaultRestSeconds !== undefined
          ? { defaultRestSeconds: data.defaultRestSeconds }
          : {}),
        ...(data.weeklyGoalDays !== undefined
          ? { weeklyGoalDays: data.weeklyGoalDays }
          : {}),
        ...(data.fitnessGoal !== undefined
          ? { fitnessGoal: data.fitnessGoal }
          : {}),
      },
      select: {
        id: true,
        name: true,
        email: true,
        weightUnit: true,
        defaultRestSeconds: true,
        weeklyGoalDays: true,
        fitnessGoal: true,
      },
    });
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

  async getExerciseDetail(userId: string, exerciseId: string) {
    const exercise = await this.prisma.exercise.findUnique({
      where: { id: exerciseId },
    });

    if (!exercise) {
      throw new NotFoundException('Exercise not found');
    }

    const logs = await this.prisma.personalExerciseLog.findMany({
      where: {
        exerciseId,
        session: { userId, status: SessionStatus.COMPLETED },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        session: {
          select: { id: true, title: true, startedAt: true },
        },
      },
    });

    let bestSet: {
      weightKg: number;
      reps: number | null;
      achievedAt: Date;
    } | null = null;
    let best1RM = 0;

    const bySession = new Map<
      string,
      {
        sessionId: string;
        title: string;
        date: Date;
        sets: number;
        topWeightKg: number;
        topReps: number | null;
        estimated1RM: number;
        volumeKg: number;
      }
    >();

    for (const log of logs) {
      const w = log.weightKg ? Number(log.weightKg) : 0;
      const r = log.repsCompleted ?? 0;
      const e1rm = estimate1RM(w, log.repsCompleted);

      if (w > 0) {
        if (
          !bestSet ||
          w > bestSet.weightKg ||
          (w === bestSet.weightKg && r > (bestSet.reps ?? 0))
        ) {
          bestSet = {
            weightKg: w,
            reps: log.repsCompleted,
            achievedAt: log.createdAt,
          };
        }
      }

      if (e1rm > best1RM) best1RM = e1rm;

      const cur = bySession.get(log.sessionId) ?? {
        sessionId: log.sessionId,
        title: log.session.title,
        date: log.session.startedAt,
        sets: 0,
        topWeightKg: 0,
        topReps: null,
        estimated1RM: 0,
        volumeKg: 0,
      };

      cur.sets += 1;
      cur.volumeKg = Number((cur.volumeKg + w * r).toFixed(2));
      if (
        w > cur.topWeightKg ||
        (w === cur.topWeightKg && r > (cur.topReps ?? 0))
      ) {
        cur.topWeightKg = w;
        cur.topReps = log.repsCompleted;
      }
      if (e1rm > cur.estimated1RM) cur.estimated1RM = e1rm;

      bySession.set(log.sessionId, cur);
    }

    const history = Array.from(bySession.values())
      .sort((a, b) => b.date.getTime() - a.date.getTime())
      .slice(0, 10);

    return {
      exercise,
      bestSet,
      estimated1RM: best1RM,
      totalSetsLogged: logs.length,
      history,
    };
  }

  async getRoutineTemplates() {
    const allNames = Array.from(
      new Set(
        STARTER_ROUTINE_TEMPLATES.flatMap((t) =>
          t.exercises.map((e) => e.name),
        ),
      ),
    );

    const dbExercises = await this.prisma.exercise.findMany({
      where: {
        gymId: null,
        name: { in: allNames },
      },
      select: { id: true, name: true, muscleGroup: true },
    });

    const byName = new Map(dbExercises.map((e) => [e.name, e]));

    return STARTER_ROUTINE_TEMPLATES.map((tpl) => {
      const exercises = tpl.exercises
        .map((item, idx) => {
          const match = byName.get(item.name);
          if (!match) return null;
          return {
            exerciseId: match.id,
            name: match.name,
            muscleGroup: match.muscleGroup,
            targetSets: item.targetSets,
            targetReps: item.targetReps,
            restSeconds: item.restSeconds,
            order: idx + 1,
          };
        })
        .filter((e): e is NonNullable<typeof e> => e !== null);

      return {
        key: tpl.key,
        name: tpl.name,
        focus: tpl.focus,
        level: tpl.level,
        estimatedMinutes: tpl.estimatedMinutes,
        exercises,
      };
    });
  }

  async getRoutines(userId: string) {
    return this.prisma.personalRoutine.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
          include: {
            exercise: {
              select: { id: true, name: true, muscleGroup: true },
            },
          },
        },
      },
    });
  }

  async getRoutineById(userId: string, routineId: string) {
    const routine = await this.prisma.personalRoutine.findFirst({
      where: { id: routineId, userId },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
          include: {
            exercise: {
              select: { id: true, name: true, muscleGroup: true },
            },
          },
        },
      },
    });

    if (!routine) {
      throw new NotFoundException('Routine not found');
    }

    return routine;
  }

  async updateRoutine(
    userId: string,
    routineId: string,
    data: {
      name?: string;
      description?: string;
      exercises?: {
        exerciseId: string;
        targetSets?: number;
        targetReps?: number;
        restSeconds?: number;
      }[];
    },
  ) {
    const existing = await this.prisma.personalRoutine.findFirst({
      where: { id: routineId, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Routine not found');
    }

    const name = data.name?.trim();
    if (data.name !== undefined && !name) {
      throw new BadRequestException('Routine name cannot be empty');
    }

    if (data.exercises) {
      if (!Array.isArray(data.exercises) || data.exercises.length === 0) {
        throw new BadRequestException(
          'Add at least one exercise to the routine',
        );
      }

      const exerciseIds = Array.from(
        new Set(data.exercises.map((e) => e.exerciseId)),
      );
      const found = await this.prisma.exercise.findMany({
        where: { id: { in: exerciseIds } },
        select: { id: true },
      });

      if (found.length !== exerciseIds.length) {
        throw new BadRequestException('One or more exercises do not exist');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      if (data.exercises) {
        await tx.personalRoutineExercise.deleteMany({
          where: { routineId },
        });
      }

      return tx.personalRoutine.update({
        where: { id: routineId },
        data: {
          ...(name ? { name } : {}),
          ...(data.description !== undefined
            ? { description: data.description.trim() || null }
            : {}),
          ...(data.exercises
            ? {
                exercises: {
                  create: data.exercises.map((ex, idx) => ({
                    exerciseId: ex.exerciseId,
                    targetSets:
                      ex.targetSets && ex.targetSets > 0 ? ex.targetSets : 3,
                    targetReps:
                      ex.targetReps && ex.targetReps > 0 ? ex.targetReps : 10,
                    restSeconds:
                      ex.restSeconds && ex.restSeconds >= 15
                        ? ex.restSeconds
                        : 60,
                    order: idx + 1,
                  })),
                },
              }
            : {}),
        },
        include: {
          exercises: {
            orderBy: { order: 'asc' },
            include: {
              exercise: {
                select: { id: true, name: true, muscleGroup: true },
              },
            },
          },
        },
      });
    });
  }

  async createRoutine(
    userId: string,
    data: {
      name: string;
      description?: string;
      exercises: {
        exerciseId: string;
        targetSets?: number;
        targetReps?: number;
        restSeconds?: number;
      }[];
    },
  ) {
    const name = data.name?.trim();
    if (!name) {
      throw new BadRequestException('Routine name is required');
    }
    if (!Array.isArray(data.exercises) || data.exercises.length === 0) {
      throw new BadRequestException('Add at least one exercise to the routine');
    }

    const exerciseIds = Array.from(
      new Set(data.exercises.map((e) => e.exerciseId)),
    );
    const found = await this.prisma.exercise.findMany({
      where: { id: { in: exerciseIds } },
      select: { id: true },
    });

    if (found.length !== exerciseIds.length) {
      throw new BadRequestException('One or more exercises do not exist');
    }

    return this.prisma.personalRoutine.create({
      data: {
        userId,
        name,
        description: data.description?.trim() || null,
        exercises: {
          create: data.exercises.map((ex, idx) => ({
            exerciseId: ex.exerciseId,
            targetSets: ex.targetSets && ex.targetSets > 0 ? ex.targetSets : 3,
            targetReps: ex.targetReps && ex.targetReps > 0 ? ex.targetReps : 10,
            restSeconds:
              ex.restSeconds && ex.restSeconds >= 15 ? ex.restSeconds : 60,
            order: idx + 1,
          })),
        },
      },
      include: {
        exercises: {
          orderBy: { order: 'asc' },
          include: {
            exercise: {
              select: { id: true, name: true, muscleGroup: true },
            },
          },
        },
      },
    });
  }

  async deleteRoutine(userId: string, routineId: string) {
    const existing = await this.prisma.personalRoutine.findFirst({
      where: { id: routineId, userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Routine not found');
    }

    await this.prisma.personalRoutine.delete({ where: { id: routineId } });
    return { deleted: true, id: routineId };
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

  async startSession(userId: string, title?: string, routineId?: string) {
    const existing = await this.getActiveSession(userId);
    if (existing) {
      return existing;
    }

    let resolvedTitle = title?.trim() || 'Freestyle Workout';
    if (routineId) {
      const routine = await this.prisma.personalRoutine.findFirst({
        where: { id: routineId, userId },
        select: { name: true },
      });
      if (!routine) {
        throw new NotFoundException('Routine not found');
      }
      resolvedTitle = routine.name;
    }

    return this.prisma.personalWorkoutSession.create({
      data: {
        userId,
        title: resolvedTitle,
        status: SessionStatus.IN_PROGRESS,
      },
      include: {
        logs: {
          orderBy: [{ createdAt: 'asc' }, { setNumber: 'asc' }],
        },
      },
    });
  }

  async updateSessionNotes(userId: string, sessionId: string, notes: string) {
    const session = await this.prisma.personalWorkoutSession.findFirst({
      where: { id: sessionId, userId },
      select: { id: true },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found');
    }

    return this.prisma.personalWorkoutSession.update({
      where: { id: session.id },
      data: { notes: notes.trim() || null },
      select: { id: true, notes: true },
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
      setType?: string;
      rpe?: number;
    },
  ) {
    const setType = data.setType ? data.setType.toUpperCase() : 'WORKING';
    if (!ALLOWED_SET_TYPES.has(setType)) {
      throw new BadRequestException(`Invalid setType: ${setType}`);
    }

    if (
      data.rpe !== undefined &&
      (!Number.isInteger(data.rpe) || data.rpe < 1 || data.rpe > 10)
    ) {
      throw new BadRequestException('rpe must be an integer between 1 and 10');
    }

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
      const [existingCount, previousBest] = await Promise.all([
        tx.personalExerciseLog.count({
          where: { sessionId: session.id, exerciseId: exercise.id },
        }),
        data.weightKg && data.weightKg > 0 && setType !== 'WARMUP'
          ? tx.personalExerciseLog.findFirst({
              where: {
                exerciseId: exercise.id,
                weightKg: { not: null },
                setType: { not: 'WARMUP' },
                session: { userId },
              },
              orderBy: { weightKg: 'desc' },
              select: { weightKg: true },
            })
          : null,
      ]);

      const created = await tx.personalExerciseLog.create({
        data: {
          sessionId: session.id,
          exerciseId: exercise.id,
          exerciseNameSnapshot: exercise.name,
          setNumber: existingCount + 1,
          setType,
          rpe: data.rpe ?? null,
          weightKg: data.weightKg ?? null,
          repsCompleted: data.repsCompleted ?? null,
          durationSeconds: data.durationSeconds ?? null,
        },
      });

      const prevWeight = previousBest?.weightKg
        ? Number(previousBest.weightKg)
        : 0;
      const isNewPR =
        Boolean(data.weightKg && data.weightKg > 0) &&
        setType !== 'WARMUP' &&
        (data.weightKg ?? 0) > prevWeight;

      return { ...created, isNewPR };
    });
  }

  async deleteLog(userId: string, sessionId: string, logId: string) {
    const log = await this.prisma.personalExerciseLog.findFirst({
      where: {
        id: logId,
        sessionId,
        session: { userId, status: SessionStatus.IN_PROGRESS },
      },
      select: { id: true },
    });

    if (!log) {
      throw new NotFoundException('Log entry not found in active session');
    }

    await this.prisma.personalExerciseLog.delete({ where: { id: log.id } });
    return { deleted: true, id: log.id };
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

      const totalVolumeKg = updatedSession.logs.reduce((sum, l) => {
        const w = l.weightKg ? Number(l.weightKg) : 0;
        const r = l.repsCompleted ?? 0;
        return sum + w * r;
      }, 0);

      return {
        session: updatedSession,
        summary: {
          totalSets: updatedSession.logs.length,
          totalVolumeKg: Number(totalVolumeKg.toFixed(2)),
        },
        streak: { currentStreak: nextStreak, longestStreak },
      };
    });
  }

  async getProgress(userId: string) {
    const [user, completedSessions, allLogs] = await Promise.all([
      this.prisma.user.findFirst({
        where: { id: userId, deletedAt: null },
        select: {
          currentStreak: true,
          longestStreak: true,
          lastWorkoutDate: true,
          weeklyGoalDays: true,
        },
      }),
      this.prisma.personalWorkoutSession.findMany({
        where: { userId, status: SessionStatus.COMPLETED },
        orderBy: [{ endedAt: 'desc' }, { startedAt: 'desc' }],
        include: {
          logs: {
            select: { weightKg: true, repsCompleted: true, setType: true },
          },
        },
      }),
      this.prisma.personalExerciseLog.findMany({
        where: {
          session: { userId, status: SessionStatus.COMPLETED },
        },
        orderBy: { createdAt: 'asc' },
        select: {
          exerciseNameSnapshot: true,
          weightKg: true,
          repsCompleted: true,
          setType: true,
          createdAt: true,
          exercise: { select: { muscleGroup: true } },
          session: { select: { startedAt: true } },
        },
      }),
    ]);

    if (!user) {
      throw new NotFoundException('User not found');
    }

    // 1. Personal records + PR day tracking
    const prMap = new Map<
      string,
      {
        exerciseName: string;
        maxWeightKg: number;
        reps: number | null;
        estimated1RM: number;
        achievedAt: Date;
      }
    >();
    const prDates = new Set<string>();

    // 2. Muscle group split
    const muscleMap = new Map<string, { sets: number; volumeKg: number }>();
    let totalAllSets = 0;

    for (const log of allLogs) {
      const weight = log.weightKg ? Number(log.weightKg) : 0;
      const reps = log.repsCompleted ?? 0;
      const mg = log.exercise.muscleGroup;

      const curM = muscleMap.get(mg) ?? { sets: 0, volumeKg: 0 };
      curM.sets += 1;
      curM.volumeKg += weight * reps;
      muscleMap.set(mg, curM);
      totalAllSets += 1;

      if (weight > 0 && log.setType !== 'WARMUP') {
        const existing = prMap.get(log.exerciseNameSnapshot);
        const isBetter =
          !existing ||
          weight > existing.maxWeightKg ||
          (weight === existing.maxWeightKg && reps > (existing.reps ?? 0));

        if (isBetter) {
          prMap.set(log.exerciseNameSnapshot, {
            exerciseName: log.exerciseNameSnapshot,
            maxWeightKg: weight,
            reps: log.repsCompleted,
            estimated1RM: estimate1RM(weight, log.repsCompleted),
            achievedAt: log.createdAt,
          });
          prDates.add(log.session.startedAt.toISOString().slice(0, 10));
        }
      }
    }

    const personalRecords = Array.from(prMap.values()).sort(
      (a, b) => b.maxWeightKg - a.maxWeightKg,
    );

    const muscleBreakdown = Array.from(muscleMap.entries())
      .map(([muscleGroup, stats]) => ({
        muscleGroup,
        sets: stats.sets,
        volumeKg: Number(stats.volumeKg.toFixed(2)),
        percent:
          totalAllSets > 0 ? Math.round((stats.sets / totalAllSets) * 100) : 0,
      }))
      .sort((a, b) => b.sets - a.sets);

    // 3. Calendar days (last 60 days)
    const dayMap = new Map<string, { sessions: number; hadPR: boolean }>();
    for (const s of completedSessions) {
      const key = s.startedAt.toISOString().slice(0, 10);
      const cur = dayMap.get(key) ?? { sessions: 0, hadPR: false };
      cur.sessions += 1;
      if (prDates.has(key)) cur.hadPR = true;
      dayMap.set(key, cur);
    }

    const calendarDays = Array.from(dayMap.entries())
      .map(([date, info]) => ({ date, ...info }))
      .sort((a, b) => a.date.localeCompare(b.date));

    // 4. Recent sessions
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

    // 5. Readiness Score (real calculation from consistency, recovery & load)
    const nowMs = Date.now();
    const last14Days = completedSessions.filter(
      (s) => nowMs - s.startedAt.getTime() <= 14 * 86400_000,
    ).length;
    const last3Days = completedSessions.filter(
      (s) => nowMs - s.startedAt.getTime() <= 3 * 86400_000,
    ).length;
    const hoursSinceLast = user.lastWorkoutDate
      ? (nowMs - user.lastWorkoutDate.getTime()) / 3600_000
      : 72;

    const consistency = Math.min(
      100,
      Math.round((last14Days / Math.max(1, user.weeklyGoalDays * 2)) * 100),
    );
    const recovery =
      hoursSinceLast >= 36
        ? 95
        : hoursSinceLast >= 20
          ? 84
          : hoursSinceLast >= 12
            ? 70
            : 58;
    const trainingLoad = last3Days <= 2 ? 90 : last3Days === 3 ? 76 : 62;
    const score = Math.round(
      consistency * 0.35 + recovery * 0.4 + trainingLoad * 0.25,
    );

    const headline =
      score >= 82
        ? 'Ready to push'
        : score >= 65
          ? 'Solid training day'
          : 'Light session or rest';

    const insight =
      completedSessions.length === 0
        ? 'Log your first workout to unlock personalized readiness insights.'
        : hoursSinceLast >= 48
          ? 'Well recovered. Good window to attempt a top set or PR.'
          : last3Days >= 3
            ? 'High recent volume. Focus on crisp technique or active recovery.'
            : 'Balanced workload. Stay consistent with progressive overload.';

    return {
      streak: {
        currentStreak: user.currentStreak,
        longestStreak: user.longestStreak,
      },
      totalWorkouts: completedSessions.length,
      personalRecords,
      muscleBreakdown,
      calendarDays,
      recentSessions,
      readiness: {
        score,
        headline,
        insight,
        consistency,
        recovery,
        trainingLoad,
      },
    };
  }

  async exportWorkouts(userId: string) {
    const sessions = await this.prisma.personalWorkoutSession.findMany({
      where: { userId, status: SessionStatus.COMPLETED },
      orderBy: { startedAt: 'desc' },
      include: {
        logs: {
          orderBy: [{ createdAt: 'asc' }, { setNumber: 'asc' }],
          include: {
            exercise: { select: { muscleGroup: true } },
          },
        },
      },
    });

    const lines = [
      'date,session_title,exercise,muscle_group,set_number,set_type,weight_kg,reps,rpe',
    ];

    const esc = (v: string) => `"${v.replaceAll('"', '""')}"`;

    for (const s of sessions) {
      const date = s.startedAt.toISOString().slice(0, 10);
      for (const l of s.logs) {
        lines.push(
          [
            date,
            esc(s.title),
            esc(l.exerciseNameSnapshot),
            l.exercise.muscleGroup,
            l.setNumber,
            l.setType,
            l.weightKg ? Number(l.weightKg) : '',
            l.repsCompleted ?? '',
            l.rpe ?? '',
          ].join(','),
        );
      }
    }

    return {
      filename: `gymrat-workouts-${new Date().toISOString().slice(0, 10)}.csv`,
      totalSessions: sessions.length,
      csv: lines.join('\n'),
    };
  }
}
