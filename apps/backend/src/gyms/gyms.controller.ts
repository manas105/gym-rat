import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { GymsService } from './gyms.service';
import {
  GymOperationalStatus,
  SubscriptionStatus,
  SubscriptionTier,
} from '../generated/prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';

type AuthenticatedRequest = {
  user: {
    id: string;
  };
};

@UseGuards(JwtAuthGuard, SuperAdminGuard)
@Controller('api/gyms')
export class GymsController {
  constructor(private readonly gymsService: GymsService) {}

  @Get('overview')
  overview() {
    return this.gymsService.getPlatformOverview();
  }

  @Get('audit-logs')
  auditLogs(@Query('gymId') gymId?: string, @Query('limit') limit?: string) {
    return this.gymsService.getAuditLogs(
      gymId,
      limit ? Number(limit) : undefined,
    );
  }

  @Post()
  async create(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      name: string;
      slug: string;
      tier?: SubscriptionTier;
      defaultBranchName?: string;
      trialDays?: number;
      ownerName?: string;
      ownerEmail?: string;
      ownerPassword?: string;
    },
  ) {
    return this.gymsService.createGym(body, req.user.id);
  }

  @Get()
  async findAll() {
    return this.gymsService.getAllGyms();
  }

  @Patch(':gymId/status')
  updateStatus(
    @Param('gymId') gymId: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { status: GymOperationalStatus },
  ) {
    return this.gymsService.updateGymStatus(gymId, body.status, req.user.id);
  }

  @Patch(':gymId/subscription')
  updateSubscription(
    @Param('gymId') gymId: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      tier?: SubscriptionTier;
      status?: SubscriptionStatus;
      maxBranches?: number;
      maxMembers?: number;
      extendTrialDays?: number;
    },
  ) {
    return this.gymsService.updateGymSubscription(gymId, body, req.user.id);
  }
}
