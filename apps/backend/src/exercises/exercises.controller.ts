import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { ExercisesService } from './exercises.service';
import { GymRole, MuscleGroup } from '../generated/prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';

@UseGuards(JwtAuthGuard, GymRolesGuard)
@Controller('api')
export class ExercisesController {
  constructor(private readonly exercisesService: ExercisesService) {}

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Post('gyms/:gymId/exercises')
  async createForGym(
    @Param('gymId') gymId: string,
    @Body()
    body: {
      name: string;
      muscleGroup: MuscleGroup;
      description?: string;
      guideVideoUrl?: string;
    },
  ) {
    return this.exercisesService.createExercise({ ...body, gymId });
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('gyms/:gymId/exercises')
  async findAvailable(@Param('gymId') gymId: string) {
    return this.exercisesService.getAvailableExercises(gymId);
  }
}