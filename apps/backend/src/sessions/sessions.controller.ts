import { Controller, Get, Post, Param, Body, Req, UseGuards } from '@nestjs/common';
import { SessionsService } from './sessions.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';

type AuthenticatedRequest = {
  user: {
    id: string;
    isSuperAdmin?: boolean;
  };
};

@UseGuards(JwtAuthGuard)
@Controller('api/sessions')
export class SessionsController {
  constructor(private readonly sessionsService: SessionsService) { }

  @Post('start')
  async start(
    @Req() req: AuthenticatedRequest,
    @Body() body: { memberId: string; workoutDayId?: string },
  ) {
    await this.sessionsService.assertMemberAccess(req.user, body.memberId);
    return this.sessionsService.startSession(body.memberId, body.workoutDayId);
  }

  @Get(':sessionId/route')
  async getRoutedWorkout(
    @Param('sessionId') sessionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.sessionsService.assertSessionAccess(req.user, sessionId);
    return this.sessionsService.getRoutedWorkout(sessionId);
  }

  @Post(':sessionId/machines/:machineId/start')
  async lockMachine(
    @Param('sessionId') sessionId: string,
    @Param('machineId') machineId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.sessionsService.assertSessionAccess(req.user, sessionId);
    return this.sessionsService.startMachineUsage(sessionId, machineId);
  }

  @Post(':sessionId/machines/:machineId/finish')
  async releaseMachine(
    @Param('sessionId') sessionId: string,
    @Param('machineId') machineId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.sessionsService.assertSessionAccess(req.user, sessionId);
    return this.sessionsService.finishMachineUsage(sessionId, machineId);
  }

  @Post(':sessionId/machines/scan')
  async scanMachine(
    @Param('sessionId') sessionId: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { qrToken: string },
  ) {
    await this.sessionsService.assertSessionAccess(req.user, sessionId);
    return this.sessionsService.scanAndLockMachine(sessionId, body.qrToken);
  }

  @Post(':sessionId/logs')
  async logSet(
    @Param('sessionId') sessionId: string,
    @Req() req: AuthenticatedRequest,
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
    await this.sessionsService.assertSessionAccess(req.user, sessionId);
    return this.sessionsService.logSet(sessionId, body);
  }

  @Post(':sessionId/complete')
  async complete(
    @Param('sessionId') sessionId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    await this.sessionsService.assertSessionAccess(req.user, sessionId);
    return this.sessionsService.completeSession(sessionId);
  }
}