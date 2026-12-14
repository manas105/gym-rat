import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { WorkoutsService } from './workouts.service';
import { GymRole } from '../generated/prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';

@Controller('api')
export class WorkoutsController {
  constructor(private readonly workoutsService: WorkoutsService) {}

  @Post('branches/:branchId/workout-plans')
  @UseGuards(JwtAuthGuard, GymRolesGuard)
  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  async createPlan(
    @Param('branchId') branchId: string,
    @Body()
    body: {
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
    return this.workoutsService.createWorkoutPlan(branchId, body);
  }

  @Get('members/:memberId/active-plan')
  async getActivePlan(@Param('memberId') memberId: string) {
    return this.workoutsService.getMemberActivePlan(memberId);
  }
}
