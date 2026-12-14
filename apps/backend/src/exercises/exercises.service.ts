import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { MuscleGroup } from '../generated/prisma/client';

@Injectable()
export class ExercisesService {
  constructor(private prisma: PrismaService) {}

  async createExercise(data: {
    gymId?: string;
    name: string;
    muscleGroup: MuscleGroup;
    description?: string;
    guideVideoUrl?: string;
  }) {
    return this.prisma.exercise.create({
      data: {
        gymId: data.gymId ?? null,
        name: data.name.trim(),
        muscleGroup: data.muscleGroup,
        description: data.description,
        guideVideoUrl: data.guideVideoUrl,
      },
    });
  }

  async getAvailableExercises(gymId: string) {
    // Returns both global catalog exercises (gymId: null) and this gym's custom exercises
    return this.prisma.exercise.findMany({
      where: {
        OR: [{ gymId: null }, { gymId }],
      },
      orderBy: [{ muscleGroup: 'asc' }, { name: 'asc' }],
    });
  }
}