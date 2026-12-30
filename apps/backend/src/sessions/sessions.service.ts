import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  GymRole,
  MachineStatus,
  MembershipAccountStatus,
  Prisma,
  SessionStatus,
} from '../generated/prisma/client';

@Injectable()
export class SessionsService {
  constructor(private prisma: PrismaService) { }

  async assertMemberAccess(
    actor: { id: string; isSuperAdmin?: boolean },
    memberId: string,
  ) {
    const member = await this.prisma.memberProfile.findFirst({
      where: { id: memberId, deletedAt: null },
      select: {
        id: true,
        gymId: true,
        branchId: true,
        gymMembership: { select: { userId: true } },
      },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    if (actor.isSuperAdmin || member.gymMembership.userId === actor.id) {
      return;
    }

    const staffMembership = await this.prisma.gymMembership.findFirst({
      where: {
        userId: actor.id,
        gymId: member.gymId,
        status: MembershipAccountStatus.ACTIVE,
      },
      include: {
        roles: true,
        trainerAssignments: {
          where: { isActive: true, branchId: member.branchId },
          select: { id: true },
        },
      },
    });

    const isAuthorizedStaff =
      staffMembership?.roles.some(
        (r) =>
          r.role === GymRole.OWNER ||
          (r.role === GymRole.MANAGER &&
            (r.branchId === null || r.branchId === member.branchId)),
      ) ||
      (staffMembership?.roles.some((r) => r.role === GymRole.TRAINER) &&
        (staffMembership?.trainerAssignments.length ?? 0) > 0);

    if (!isAuthorizedStaff) {
      throw new ForbiddenException('Insufficient permissions for this member');
    }
  }

  async assertSessionAccess(
    actor: { id: string; isSuperAdmin?: boolean },
    sessionId: string,
  ) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      select: { memberId: true },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found');
    }

    return this.assertMemberAccess(actor, session.memberId);
  }

  // 1. Start a new workout session for a member
  async startSession(memberId: string, workoutDayId?: string) {
    const member = await this.prisma.memberProfile.findFirst({
      where: { id: memberId, deletedAt: null },
      select: { id: true, branchId: true, gymId: true },
    });

    if (!member) {
      throw new NotFoundException('Member not found');
    }

    let planRevisionId: string | null = null;

    if (workoutDayId) {
      const day = await this.prisma.workoutDay.findFirst({
        where: { id: workoutDayId, branchId: member.branchId },
        select: { id: true, planRevisionId: true },
      });

      if (!day) {
        throw new NotFoundException('Workout day not found in this branch');
      }
      planRevisionId = day.planRevisionId;
    }

    try {
      return await this.prisma.workoutSession.create({
        data: {
          memberId: member.id,
          branchId: member.branchId,
          gymId: member.gymId,
          planRevisionId,
          workoutDayId: workoutDayId ?? null,
          status: SessionStatus.IN_PROGRESS,
        },
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'Member already has an active workout session in progress',
        );
      }
      throw error;
    }
  }

  // 2. CORE USP: Dynamic Equipment Routing Engine
  async getRoutedWorkout(sessionId: string) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      include: {
        workoutDay: {
          include: {
            exercises: {
              orderBy: { order: 'asc' },
              include: {
                exercise: true,
                primaryMachine: true,
                alternatives: {
                  orderBy: { priority: 'asc' },
                  include: { machine: true },
                },
              },
            },
          },
        },
        exerciseLogs: {
          select: { workoutExerciseId: true, setNumber: true },
        },
        machineUsages: {
          where: { endedAt: null },
          include: { machine: true },
        },
      },
    });

    if (!session) {
      throw new NotFoundException('Workout session not found');
    }

    // Fetch all ACTIVE machines in this branch + who is currently using them
    const branchMachines = await this.prisma.machine.findMany({
      where: { branchId: session.branchId, status: MachineStatus.ACTIVE },
      include: {
        usageLogs: {
          where: { endedAt: null },
          select: { id: true, sessionId: true },
          take: 1,
        },
      },
    });

    const isMachineFreeForMe = (machineId: string) => {
      const m = branchMachines.find((bm) => bm.id === machineId);
      if (!m) return false;
      const openUsage = m.usageLogs[0];
      return !openUsage || openUsage.sessionId === session.id;
    };

    // Count completed sets per planned exercise
    const completedSetsMap = new Map<string, number>();
    for (const log of session.exerciseLogs) {
      if (log.workoutExerciseId) {
        completedSetsMap.set(
          log.workoutExerciseId,
          (completedSetsMap.get(log.workoutExerciseId) ?? 0) + 1,
        );
      }
    }

    const exercises = session.workoutDay?.exercises ?? [];

    const routedExercises = exercises.map((ex) => {
      const setsCompleted = completedSetsMap.get(ex.id) ?? 0;
      const isCompleted = setsCompleted >= ex.sets;

      // Priority 1: Primary machine is free
      if (ex.primaryMachine && isMachineFreeForMe(ex.primaryMachine.id)) {
        return {
          workoutExerciseId: ex.id,
          exerciseId: ex.exerciseId,
          exerciseName: ex.exercise.name,
          muscleGroup: ex.exercise.muscleGroup,
          sets: ex.sets,
          setsCompleted,
          isCompleted,
          minReps: ex.minReps,
          maxReps: ex.maxReps,
          targetDurationSeconds: ex.targetDurationSeconds,
          restSeconds: ex.restSeconds,
          routingStatus: 'PRIMARY_AVAILABLE' as const,
          recommendedMachine: ex.primaryMachine,
          routingMessage: null,
        };
      }

      // Priority 2: First free trainer-defined alternative machine
      const freeAlt = ex.alternatives.find((alt) =>
        isMachineFreeForMe(alt.machine.id),
      );
      if (freeAlt) {
        return {
          workoutExerciseId: ex.id,
          exerciseId: ex.exerciseId,
          exerciseName: ex.exercise.name,
          muscleGroup: ex.exercise.muscleGroup,
          sets: ex.sets,
          setsCompleted,
          isCompleted,
          minReps: ex.minReps,
          maxReps: ex.maxReps,
          targetDurationSeconds: ex.targetDurationSeconds,
          restSeconds: ex.restSeconds,
          routingStatus: 'REROUTED_ALTERNATIVE' as const,
          recommendedMachine: freeAlt.machine,
          routingMessage: `${ex.primaryMachine?.name ?? 'Primary machine'} is busy. Routed to ${freeAlt.machine.name}.`,
        };
      }

      // Priority 3: Any free ACTIVE machine in this branch for the same muscle group
      const fallbackMachine = branchMachines.find(
        (m) =>
          m.muscleGroup === ex.exercise.muscleGroup && isMachineFreeForMe(m.id),
      );
      if (fallbackMachine) {
        return {
          workoutExerciseId: ex.id,
          exerciseId: ex.exerciseId,
          exerciseName: ex.exercise.name,
          muscleGroup: ex.exercise.muscleGroup,
          sets: ex.sets,
          setsCompleted,
          isCompleted,
          minReps: ex.minReps,
          maxReps: ex.maxReps,
          targetDurationSeconds: ex.targetDurationSeconds,
          restSeconds: ex.restSeconds,
          routingStatus: 'REROUTED_FALLBACK' as const,
          recommendedMachine: {
            id: fallbackMachine.id,
            name: fallbackMachine.name,
            muscleGroup: fallbackMachine.muscleGroup,
          },
          routingMessage: `Primary & alternatives are busy. Suggested open ${fallbackMachine.muscleGroup} station: ${fallbackMachine.name}.`,
        };
      }

      // Priority 4: Bodyweight / no machine required vs all busy
      if (!ex.primaryMachineId) {
        return {
          workoutExerciseId: ex.id,
          exerciseId: ex.exerciseId,
          exerciseName: ex.exercise.name,
          muscleGroup: ex.exercise.muscleGroup,
          sets: ex.sets,
          setsCompleted,
          isCompleted,
          minReps: ex.minReps,
          maxReps: ex.maxReps,
          targetDurationSeconds: ex.targetDurationSeconds,
          restSeconds: ex.restSeconds,
          routingStatus: 'NO_MACHINE_REQUIRED' as const,
          recommendedMachine: null,
          routingMessage: null,
        };
      }

      return {
        workoutExerciseId: ex.id,
        exerciseId: ex.exerciseId,
        exerciseName: ex.exercise.name,
        muscleGroup: ex.exercise.muscleGroup,
        sets: ex.sets,
        setsCompleted,
        isCompleted,
        minReps: ex.minReps,
        maxReps: ex.maxReps,
        targetDurationSeconds: ex.targetDurationSeconds,
        restSeconds: ex.restSeconds,
        routingStatus: 'ALL_BUSY' as const,
        recommendedMachine: null,
        routingMessage:
          'All matching machines are currently in use. Jump to another open exercise below to skip the queue.',
      };
    });

    // Pick the best immediate next step: first uncompleted exercise that isn't blocked
    const recommendedNext =
      routedExercises.find(
        (ex) => !ex.isCompleted && ex.routingStatus !== 'ALL_BUSY',
      ) ??
      routedExercises.find((ex) => !ex.isCompleted) ??
      null;

    return {
      sessionId: session.id,
      status: session.status,
      startedAt: session.startedAt,
      activeMachine: session.machineUsages[0]?.machine ?? null,
      recommendedNext,
      exercises: routedExercises,
    };
  }

  // 3. Lock a machine atomically (protected by one_open_usage_per_machine index)
  async startMachineUsage(sessionId: string, machineId: string) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      select: { id: true, branchId: true, status: true },
    });

    if (!session || session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Active workout session not found');
    }

    try {
      return await this.prisma.$transaction(async (tx) => {
        // Release any other machine currently held by this session
        await tx.machineUsage.updateMany({
          where: { sessionId: session.id, endedAt: null },
          data: { endedAt: new Date() },
        });

        // Create new lock; PostgreSQL rejects if another member grabbed it first
        return tx.machineUsage.create({
          data: {
            sessionId: session.id,
            machineId,
            branchId: session.branchId,
          },
          include: { machine: true },
        });
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException(
          'This machine was just taken by another member. Fetching an open alternative.',
        );
      }
      throw error;
    }
  }

  // 4. Release a machine when finished with an exercise
  async finishMachineUsage(sessionId: string, machineId: string) {
    return this.prisma.machineUsage.updateMany({
      where: { sessionId, machineId, endedAt: null },
      data: { endedAt: new Date() },
    });
  }

  // 5. Log a completed set (with immutable name snapshots)
  async logSet(
    sessionId: string,
    data: {
      workoutExerciseId?: string;
      exerciseId: string;
      machineId?: string;
      setNumber: number;
      weightKg?: number;
      repsCompleted?: number;
      durationSeconds?: number;
      distanceMeters?: number;
    },
  ) {
    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      select: { id: true, branchId: true, gymId: true, status: true },
    });

    if (!session || session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Active workout session not found');
    }

    const [exercise, machine] = await Promise.all([
      this.prisma.exercise.findUnique({
        where: { id: data.exerciseId },
        select: { name: true },
      }),
      data.machineId
        ? this.prisma.machine.findUnique({
          where: { id: data.machineId },
          select: { name: true },
        })
        : null,
    ]);

    if (!exercise) {
      throw new NotFoundException('Exercise not found');
    }

    return this.prisma.exerciseLog.create({
      data: {
        sessionId: session.id,
        workoutExerciseId: data.workoutExerciseId ?? null,
        exerciseId: data.exerciseId,
        branchId: session.branchId,
        gymId: session.gymId,
        exerciseNameSnapshot: exercise.name,
        machineNameSnapshot: machine?.name ?? null,
        setNumber: data.setNumber,
        weightKg: data.weightKg ?? null,
        repsCompleted: data.repsCompleted ?? null,
        durationSeconds: data.durationSeconds ?? null,
        distanceMeters: data.distanceMeters ?? null,
      },
    });
  }

  // 6. Finish workout session, release all machines, and update streak
  async completeSession(sessionId: string) {
    const now = new Date();

    return this.prisma.$transaction(async (tx) => {
      const session = await tx.workoutSession.findUnique({
        where: { id: sessionId },
        include: { member: true },
      });

      if (!session || session.status !== SessionStatus.IN_PROGRESS) {
        throw new BadRequestException('Active workout session not found');
      }

      // Free any machine still locked by this session
      await tx.machineUsage.updateMany({
        where: { sessionId: session.id, endedAt: null },
        data: { endedAt: now },
      });

      const updatedSession = await tx.workoutSession.update({
        where: { id: session.id },
        data: {
          status: SessionStatus.COMPLETED,
          endedAt: now,
        },
      });

      // Update denormalized streak counters
      const todayStr = now.toISOString().slice(0, 10);
      const lastStr = session.member.lastWorkoutDate
        ? session.member.lastWorkoutDate.toISOString().slice(0, 10)
        : null;

      let nextStreak = session.member.currentStreak;
      if (lastStr !== todayStr) {
        const yesterday = new Date(now);
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayStr = yesterday.toISOString().slice(0, 10);

        nextStreak = lastStr === yesterdayStr ? nextStreak + 1 : 1;
      }

      const longestStreak = Math.max(session.member.longestStreak, nextStreak);

      await tx.memberProfile.update({
        where: { id: session.memberId },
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

  async scanAndLockMachine(sessionId: string, rawQrValue: string) {
    const qrToken = rawQrValue.trim().replace(/^gymrat:\/\/machine\//i, '');
    if (!qrToken) {
      throw new BadRequestException('Invalid QR code');
    }

    const session = await this.prisma.workoutSession.findUnique({
      where: { id: sessionId },
      select: { id: true, branchId: true, status: true },
    });

    if (!session || session.status !== SessionStatus.IN_PROGRESS) {
      throw new BadRequestException('Active workout session not found');
    }

    const machine = await this.prisma.machine.findUnique({
      where: { qrToken },
      select: { id: true, name: true, branchId: true, status: true },
    });

    if (!machine || machine.branchId !== session.branchId) {
      throw new NotFoundException('Machine QR not recognized for this branch');
    }

    if (machine.status !== 'ACTIVE') {
      throw new BadRequestException(
        `${machine.name} is currently ${machine.status.toLowerCase()}`,
      );
    }

    const usage = await this.startMachineUsage(sessionId, machine.id);
    return { machine: { id: machine.id, name: machine.name }, usage };
  }
}
