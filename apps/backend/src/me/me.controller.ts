import {
  Body,
  Controller,
  Get,
  Param,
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

  @Get('exercises')
  getExercises(
    @Req() req: AuthenticatedRequest,
    @Query('muscleGroup') muscleGroup?: string,
  ) {
    return this.meService.getExercises(req.user.id, muscleGroup);
  }

  @Get('sessions/active')
  getActiveSession(@Req() req: AuthenticatedRequest) {
    return this.meService.getActiveSession(req.user.id);
  }

  @Post('sessions/start')
  startSession(
    @Req() req: AuthenticatedRequest,
    @Body() body: { title?: string },
  ) {
    return this.meService.startSession(req.user.id, body?.title);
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
    },
  ) {
    return this.meService.logSet(req.user.id, sessionId, body);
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
}
