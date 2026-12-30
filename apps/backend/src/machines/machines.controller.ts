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
import { MachinesService } from './machines.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';
import {
  GymRole,
  MachineStatus,
  MuscleGroup,
} from '../generated/prisma/client';

type AuthenticatedRequest = {
  user: {
    id: string;
  };
};

@UseGuards(JwtAuthGuard, GymRolesGuard)
@Controller('api')
export class MachinesController {
  constructor(private readonly machinesService: MachinesService) { }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('branches/:branchId/machines')
  create(
    @Param('branchId') branchId: string,
    @Body() body: { name: string; muscleGroup: MuscleGroup; quantity?: number },
  ) {
    return this.machinesService.addMachines(branchId, body);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('branches/:branchId/machines')
  findByBranch(@Param('branchId') branchId: string) {
    return this.machinesService.getBranchMachines(branchId);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('branches/:branchId/floor')
  getLiveFloor(@Param('branchId') branchId: string) {
    return this.machinesService.getLiveFloor(branchId);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Post('machines/:id/force-release')
  forceRelease(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    return this.machinesService.forceReleaseMachine(id, req.user.id);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('machines/:id/regenerate-qr')
  regenerateQr(@Param('id') id: string, @Req() req: any) {
    return this.machinesService.regenerateQrToken(id, req.user.id);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Patch('machines/:id/status')
  updateStatus(
    @Param('id') id: string,
    @Req() req: AuthenticatedRequest,
    @Body() body: { status: MachineStatus; notes?: string },
  ) {
    return this.machinesService.updateStatus(
      id,
      body.status,
      req.user.id,
      body.notes,
    );
  }
}
