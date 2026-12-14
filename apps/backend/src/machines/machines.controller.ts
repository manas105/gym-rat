import {
  Controller,
  Get,
  Post,
  Patch,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { MachinesService } from './machines.service';
import {
  GymRole,
  MachineStatus,
  MuscleGroup,
} from '../generated/prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';

@Controller('api')
export class MachinesController {
  constructor(private readonly machinesService: MachinesService) {}

  @Post('branches/:branchId/machines')
  @UseGuards(JwtAuthGuard, GymRolesGuard)
  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  async create(
    @Param('branchId') branchId: string,
    @Body() body: { name: string; muscleGroup: MuscleGroup; quantity?: number },
  ) {
    return this.machinesService.addMachines(branchId, body);
  }

  @Get('branches/:branchId/machines')
  async findByBranch(@Param('branchId') branchId: string) {
    return this.machinesService.getBranchMachines(branchId);
  }

  @Patch('machines/:id/status')
  @UseGuards(JwtAuthGuard, GymRolesGuard)
  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  async updateStatus(
    @Param('id') id: string,
    @Body() body: { status: MachineStatus },
  ) {
    return this.machinesService.updateStatus(id, body.status);
  }
}
