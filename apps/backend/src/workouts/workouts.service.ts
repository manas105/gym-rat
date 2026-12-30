import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { GymRole, MembershipAccountStatus } from '../generated/prisma/client';

@Injectable()
export class WorkoutsService {
  constructor(private prisma: PrismaService) {}

  async createWorkoutPlan(
    branchId: string,
    data: {
      memberId?: string;
      trainerAssignmentId: string;
      createdById: string;
      name: string;
      description?: string;
      isTemplate?: boolean;
      publishImmediately?: boolean;
      days: {
        name: string;
        dayOrder: number;
        exercises: {
          exerciseId: string;
          primaryMachineId?: string;
          alternativeMachineIds?: string[];
          sets: number;
          minReps?: number;
          maxReps?: number;
          targetDurationSeconds?: number;
          restSeconds?: number;
          order: number;
        }[];
      }[];
    },
  ) {
    const branch = await this.prisma.branch.findFirst({
      where: { id: branchId, deletedAt: null },
      select: { id: true, gymId: true },
    });

    if (!branch) {
      throw new NotFoundException('Branch not found');
    }

    const isTemplate = Boolean(data.isTemplate);

    return this.prisma.$transaction(async (tx) => {
      // Respect one_active_plan_per_member partial unique index
      if (!isTemplate && data.memberId) {
        await tx.workoutPlan.updateMany({
          where: {
            memberId: data.memberId,
            isActive: true,
            isTemplate: false,
            deletedAt: null,
          },
          data: { isActive: false },
        });
      }

      // 1. Create Plan
      const plan = await tx.workoutPlan.create({
        data: {
          branchId: branch.id,
          gymId: branch.gymId,
          memberId: isTemplate ? null : data.memberId,
          trainerAssignmentId: data.trainerAssignmentId,
          name: data.name.trim(),
          description: data.description,
          isTemplate,
          isActive: true,
        },
      });

      // 2. Create Revision 1 as Draft (so children can be inserted before publish lock)
      const revision = await tx.workoutPlanRevision.create({
        data: {
          workoutPlanId: plan.id,
          branchId: branch.id,
          gymId: branch.gymId,
          version: 1,
          isPublished: false,
          createdById: data.createdById,
        },
      });

      // 3. Create Days, Exercises & Alternative Machines
      for (const day of data.days) {
        const createdDay = await tx.workoutDay.create({
          data: {
            planRevisionId: revision.id,
            branchId: branch.id,
            gymId: branch.gymId,
            name: day.name.trim(),
            dayOrder: day.dayOrder,
          },
        });

        for (const ex of day.exercises) {
          const createdEx = await tx.workoutExercise.create({
            data: {
              workoutDayId: createdDay.id,
              branchId: branch.id,
              gymId: branch.gymId,
              exerciseId: ex.exerciseId,
              primaryMachineId: ex.primaryMachineId ?? null,
              sets: ex.sets,
              minReps: ex.minReps ?? null,
              maxReps: ex.maxReps ?? null,
              targetDurationSeconds: ex.targetDurationSeconds ?? null,
              restSeconds: ex.restSeconds ?? 60,
              order: ex.order,
            },
          });

          if (ex.alternativeMachineIds?.length) {
            await tx.workoutExerciseAlternativeMachine.createMany({
              data: ex.alternativeMachineIds.map((machineId, idx) => ({
                workoutExerciseId: createdEx.id,
                machineId,
                branchId: branch.id,
                priority: idx + 1,
              })),
            });
          }
        }
      }

      // 4. Publish Revision if requested (locks revision via trg_immutable_published_revision)
      if (data.publishImmediately) {
        await tx.workoutPlanRevision.update({
          where: { id: revision.id },
          data: { isPublished: true },
        });
      }

      return tx.workoutPlan.findUnique({
        where: { id: plan.id },
        include: {
          revisions: {
            include: {
              days: {
                orderBy: { dayOrder: 'asc' },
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
            },
          },
        },
      });
    });
  }

  async getMemberActivePlan(
    memberId: string,
    actor: { id: string; isSuperAdmin?: boolean },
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

    if (!actor.isSuperAdmin && member.gymMembership.userId !== actor.id) {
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
        throw new ForbiddenException('Insufficient permissions to view this plan');
      }
    }

    return this.prisma.workoutPlan.findFirst({
      where: {
        memberId,
        isActive: true,
        isTemplate: false,
        deletedAt: null,
      },
      include: {
        revisions: {
          where: { isPublished: true },
          orderBy: { version: 'desc' },
          take: 1,
          include: {
            days: {
              orderBy: { dayOrder: 'asc' },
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
          },
        },
      },
    });
  }
}