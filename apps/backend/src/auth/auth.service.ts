import {
  BadRequestException,
  ConflictException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../prisma/prisma.service';
import { UserStatus } from '../generated/prisma/client';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

@Injectable()
export class AuthService {
  constructor(
    private prisma: PrismaService,
    private jwtService: JwtService,
  ) {}

  async register(data: { name: string; email: string; password: string }) {
    const name = data?.name?.trim() ?? '';
    const email = data?.email?.trim().toLowerCase() ?? '';
    const password = data?.password ?? '';

    if (!name || name.length < 2) {
      throw new BadRequestException('Name must be at least 2 characters');
    }
    if (!EMAIL_RE.test(email)) {
      throw new BadRequestException('Please provide a valid email address');
    }
    if (typeof password !== 'string' || password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters');
    }

    const existing = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
    });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await this.prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        status: UserStatus.ACTIVE,
      },
      select: { id: true, name: true, email: true, isSuperAdmin: true },
    });

    const tokenData = this.signToken(user);

    return {
      ...tokenData,
      user: {
        ...user,
        memberships: [],
      },
    };
  }

  async login(data: { email: string; password: string }) {
    const email = data?.email?.trim().toLowerCase() ?? '';
    const password = data?.password ?? '';

    if (!EMAIL_RE.test(email) || !password) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const user = await this.prisma.user.findFirst({
      where: { email, deletedAt: null },
      include: {
        gymMemberships: {
          where: { status: 'ACTIVE' },
          include: {
            gym: {
              select: {
                id: true,
                name: true,
                branches: {
                  where: { deletedAt: null },
                  orderBy: { createdAt: 'asc' },
                  select: { id: true, name: true },
                  take: 1,
                },
              },
            },
            roles: true,
            memberProfiles: { where: { deletedAt: null }, select: { id: true, branchId: true } },
            trainerAssignments: { where: { isActive: true }, select: { id: true, branchId: true } },
          },
        },
      },
    });

    if (!user || !(await bcrypt.compare(data.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === UserStatus.SUSPENDED) {
      throw new UnauthorizedException('Account is suspended');
    }

    const tokenData = this.signToken({
      id: user.id,
      email: user.email,
      isSuperAdmin: user.isSuperAdmin,
    });

    return {
      ...tokenData,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        isSuperAdmin: user.isSuperAdmin,
        memberships: user.gymMemberships,
      },
    };
  }

  private signToken(user: { id: string; email: string; isSuperAdmin: boolean }) {
    const payload = {
      sub: user.id,
      email: user.email,
      isSuperAdmin: user.isSuperAdmin,
    };

    return {
      accessToken: this.jwtService.sign(payload),
    };
  }
}