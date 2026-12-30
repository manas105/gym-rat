import { Controller, Get, Post, Param, Body, Query, UseGuards } from '@nestjs/common';
import { UsersService, type BranchUserType } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { GymRolesGuard } from '../auth/gym-roles.guard';
import { GymRoles } from '../auth/gym-roles.decorator';
import { GymRole } from '../generated/prisma/client';

@UseGuards(JwtAuthGuard, GymRolesGuard)
@Controller('api')
export class UsersController {
  constructor(private readonly usersService: UsersService) { }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER)
  @Post('branches/:branchId/users')
  async create(
    @Param('branchId') branchId: string,
    @Body() body: { name: string; email: string; type: BranchUserType },
  ) {
    return this.usersService.addUserToBranch(branchId, body);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('branches/:branchId/users')
  async findByBranch(
    @Param('branchId') branchId: string,
    @Query('type') type?: BranchUserType,
  ) {
    return this.usersService.getBranchUsers(branchId, type);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('branches/:branchId/clients/progress')
  async getClientsProgress(@Param('branchId') branchId: string) {
    return this.usersService.getBranchClientsProgress(branchId);
  }

  @GymRoles(GymRole.OWNER, GymRole.MANAGER, GymRole.TRAINER)
  @Get('branches/:branchId/clients/:memberId/progress')
  async getClientProgressDetail(
    @Param('branchId') branchId: string,
    @Param('memberId') memberId: string,
  ) {
    return this.usersService.getClientProgressDetail(branchId, memberId);
  }
}