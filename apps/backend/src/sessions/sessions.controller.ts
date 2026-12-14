import { Controller, Get, Post, Param, Body } from '@nestjs/common';
import { SessionsService } from './sessions.service';

@Controller('api/sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) {}

  @Post('start')
  async start(@Body() body: { memberId: string; workoutDayId?: string }) {
    return this.sessionsService.startSession(body.memberId, body.workoutDayId);
  }

  @Get(':sessionId/route')
  async getRoutedWorkout(@Param('sessionId') sessionId: string) {
    return this.sessionsService.getRoutedWorkout(sessionId);
  }

  @Post(':sessionId/machines/:machineId/start')
  async lockMachine(
    @Param('sessionId') sessionId: string,
    @Param('machineId') machineId: string,
  ) {
    return this.sessionsService.startMachineUsage(sessionId, machineId);
  }

  @Post(':sessionId/machines/:machineId/finish')
  async releaseMachine(
    @Param('sessionId') sessionId: string,
    @Param('machineId') machineId: string,
  ) {
    return this.sessionsService.finishMachineUsage(sessionId, machineId);
  }

  @Post(':sessionId/logs')
  async logSet(
    @Param('sessionId') sessionId: string,
    @Body()
    body: {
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
    return this.sessionsService.logSet(sessionId, body);
  }

  @Post(':sessionId/complete')
  async complete(@Param('sessionId') sessionId: string) {
    return this.sessionsService.completeSession(sessionId);
  }
}