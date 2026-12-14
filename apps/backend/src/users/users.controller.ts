import { Controller, Get, Post, Param, Body, Query } from '@nestjs/common';
import { UsersService, type BranchUserType } from './users.service';

@Controller('api')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Post('branches/:branchId/users')
  async create(
    @Param('branchId') branchId: string,
    @Body() body: { name: string; email: string; type: BranchUserType },
  ) {
    return this.usersService.addUserToBranch(branchId, body);
  }

  @Get('branches/:branchId/users')
  async findByBranch(
    @Param('branchId') branchId: string,
    @Query('type') type?: BranchUserType,
  ) {
    return this.usersService.getBranchUsers(branchId, type);
  }
}