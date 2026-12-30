import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { OwnerService } from './owner.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';
import { GymRole } from '../generated/prisma/client';

type AuthenticatedRequest = {
  user: {
    id: string;
  };
};

@UseGuards(JwtAuthGuard, GymRolesGuard)
@GymRoles(GymRole.OWNER)
@Controller('api/owner/gyms/:gymId')
export class OwnerController {
  constructor(private readonly ownerService: OwnerService) {}

  @Get('overview')
  getOverview(@Param('gymId') gymId: string) {
    return this.ownerService.getGymOverview(gymId);
  }

  @Post('branches')
  createBranch(
    @Param('gymId') gymId: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      name: string;
      address?: string;
      city?: string;
      phone?: string;
      timezone?: string;
      capacity?: number;
    },
  ) {
    return this.ownerService.createBranch(gymId, req.user.id, body);
  }

  @Patch('branches/:branchId')
  updateBranch(
    @Param('gymId') gymId: string,
    @Param('branchId') branchId: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      name?: string;
      address?: string | null;
      city?: string | null;
      phone?: string | null;
      timezone?: string;
      capacity?: number | null;
      isActive?: boolean;
    },
  ) {
    return this.ownerService.updateBranch(gymId, branchId, req.user.id, body);
  }

  @Get('staff')
  getStaff(@Param('gymId') gymId: string) {
    return this.ownerService.getGymStaff(gymId);
  }

  @Post('staff')
  addStaff(
    @Param('gymId') gymId: string,
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      name: string;
      email: string;
      password?: string;
      role: 'MANAGER' | 'TRAINER';
      branchId?: string;
    },
  ) {
    return this.ownerService.addStaff(gymId, req.user.id, body);
  }
}
