import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { SubscriptionTier } from '../generated/prisma/client';

@Injectable()
export class GymsService {
  constructor(private prisma: PrismaService) {}

  async createGym(data: {
    name: string;
    slug: string;
    tier?: SubscriptionTier;
    defaultBranchName?: string;
  }) {
    const trialEnd = new Date();
    trialEnd.setDate(trialEnd.getDate() + 14);

    return this.prisma.$transaction(async (tx) => {
      const gym = await tx.gym.create({
        data: {
          name: data.name.trim(),
          slug: data.slug.trim().toLowerCase(),
          subscriptions: {
            create: {
              tier: data.tier ?? SubscriptionTier.PRO,
              price: 0,
              endsAt: trialEnd,
              trialEndsAt: trialEnd,
            },
          },
          branches: {
            create: {
              name: data.defaultBranchName?.trim() || 'Main Branch',
            },
          },
        },
        include: {
          branches: true,
          subscriptions: true,
        },
      });

      return gym;
    });
  }

  async getAllGyms() {
    return this.prisma.gym.findMany({
      where: { deletedAt: null },
      include: {
        branches: { where: { deletedAt: null } },
        subscriptions: {
          where: { status: { in: ['TRIALING', 'ACTIVE', 'PAST_DUE'] } },
          take: 1,
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }
}