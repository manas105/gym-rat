import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { ExercisesService } from './exercises.service';
import { MuscleGroup } from '../generated/prisma/client';

@Controller('api')
export class ExercisesController {
  constructor(private readonly exercisesService: ExercisesService) {}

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

  @Get('gyms/:gymId/exercises')
  async findAvailable(@Param('gymId') gymId: string) {
    return this.exercisesService.getAvailableExercises(gymId);
  }
}