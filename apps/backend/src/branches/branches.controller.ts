import { Controller, Get, Post, Param, Body, UseGuards } from '@nestjs/common';
import { BranchesService } from './branches.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';
import { GymRole } from '../generated/prisma/client';

@Controller('api/gyms/:gymId/branches')
export class BranchesController {
  constructor(private readonly branchesService: BranchesService) {}

  @Post()
  @UseGuards(JwtAuthGuard, GymRolesGuard)
  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  async create(
    @Param('gymId') gymId: string,
    @Body()
    body: { name: string; address?: string; city?: string; timezone?: string },
  ) {
    return this.branchesService.createBranch(gymId, body);
  }

  @Get()
  async findAll(@Param('gymId') gymId: string) {
    return this.branchesService.getGymBranches(gymId);
  }
  @Get(':branchId')
async findOne(@Param('branchId') branchId: string) {
  return this.branchesService.getBranchById(branchId);
}
}
