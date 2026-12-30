import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MeService } from './me.service';

type AuthenticatedRequest = {
  user: {
    id: string;
  };
};

@UseGuards(JwtAuthGuard)
@Controller('api/me')
export class MeController {
  constructor(private readonly meService: MeService) {}

  @Get('profile')
  getProfile(@Req() req: AuthenticatedRequest) {
    return this.meService.getProfile(req.user.id);
  }

  @Patch('preferences')
  updatePreferences(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      name?: string;
      weightUnit?: string;
      defaultRestSeconds?: number;
      weeklyGoalDays?: number;
      fitnessGoal?: string | null;
    },
  ) {
    return this.meService.updatePreferences(req.user.id, body);
  }

  @Get('exercises')
  getExercises(
    @Req() req: AuthenticatedRequest,
    @Query('muscleGroup') muscleGroup?: string,
  ) {
    return this.meService.getExercises(req.user.id, muscleGroup);
  }

  @Get('exercises/:exerciseId')
  getExerciseDetail(
    @Req() req: AuthenticatedRequest,
    @Param('exerciseId') exerciseId: string,
  ) {
    return this.meService.getExerciseDetail(req.user.id, exerciseId);
  }

  @Get('routine-templates')
  getRoutineTemplates() {
    return this.meService.getRoutineTemplates();
  }

  @Get('routines')
  getRoutines(@Req() req: AuthenticatedRequest) {
    return this.meService.getRoutines(req.user.id);
  }

  @Get('routines/:routineId')
  getRoutineById(
    @Req() req: AuthenticatedRequest,
    @Param('routineId') routineId: string,
  ) {
    return this.meService.getRoutineById(req.user.id, routineId);
  }

  @Patch('routines/:routineId')
  updateRoutine(
    @Req() req: AuthenticatedRequest,
    @Param('routineId') routineId: string,
    @Body()
    body: {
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
    return this.meService.updateRoutine(req.user.id, routineId, body);
  }

  @Post('routines')
  createRoutine(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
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
    return this.meService.createRoutine(req.user.id, body);
  }

  @Delete('routines/:routineId')
  deleteRoutine(
    @Req() req: AuthenticatedRequest,
    @Param('routineId') routineId: string,
  ) {
    return this.meService.deleteRoutine(req.user.id, routineId);
  }

  @Get('sessions/active')
  getActiveSession(@Req() req: AuthenticatedRequest) {
    return this.meService.getActiveSession(req.user.id);
  }

  @Post('sessions/start')
  startSession(
    @Req() req: AuthenticatedRequest,
    @Body() body: { title?: string; routineId?: string },
  ) {
    return this.meService.startSession(
      req.user.id,
      body?.title,
      body?.routineId,
    );
  }

  @Patch('sessions/:sessionId/notes')
  updateSessionNotes(
    @Req() req: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
    @Body() body: { notes: string },
  ) {
    return this.meService.updateSessionNotes(
      req.user.id,
      sessionId,
      body?.notes ?? '',
    );
  }

  @Post('sessions/:sessionId/logs')
  logSet(
    @Req() req: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
    @Body()
    body: {
      exerciseId: string;
      weightKg?: number;
      repsCompleted?: number;
      durationSeconds?: number;
      setType?: string;
      rpe?: number;
    },
  ) {
    return this.meService.logSet(req.user.id, sessionId, body);
  }

  @Delete('sessions/:sessionId/logs/:logId')
  deleteLog(
    @Req() req: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
    @Param('logId') logId: string,
  ) {
    return this.meService.deleteLog(req.user.id, sessionId, logId);
  }

  @Post('sessions/:sessionId/complete')
  completeSession(
    @Req() req: AuthenticatedRequest,
    @Param('sessionId') sessionId: string,
  ) {
    return this.meService.completeSession(req.user.id, sessionId);
  }

  @Get('progress')
  getProgress(@Req() req: AuthenticatedRequest) {
    return this.meService.getProgress(req.user.id);
  }

  @Get('export')
  exportWorkouts(@Req() req: AuthenticatedRequest) {
    return this.meService.exportWorkouts(req.user.id);
  }
}
