import { Controller, Post, Get, Body, UseGuards } from '@nestjs/common';
import { GymsService } from './gyms.service';
import { SubscriptionTier } from '../generated/prisma/client';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SuperAdminGuard } from '../auth/super-admin.guard';

@UseGuards(JwtAuthGuard, SuperAdminGuard)
@Controller('api/gyms')
export class GymsController {
  constructor(private readonly gymsService: GymsService) {}

  @Post()
  async create(
    @Body()
    body: {
      name: string;
      slug: string;
      tier?: SubscriptionTier;
      defaultBranchName?: string;
    },
  ) {
    return this.gymsService.createGym(body);
  }

  @Get()
  async findAll() {
    return this.gymsService.getAllGyms();
  }
}
