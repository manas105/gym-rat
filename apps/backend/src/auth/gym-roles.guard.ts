import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PrismaService } from '../prisma/prisma.service';
import { GymRole, MembershipAccountStatus } from '../generated/prisma/client';
import { GYM_ROLES_KEY } from './gym-roles.decorator';

interface GymRoleRequest {
  user?: { id: string; isSuperAdmin?: boolean };
  params?: { gymId?: string; branchId?: string; id?: string };
  tenant?: { gymId: string; branchId: string | null; membershipId: string };
}

@Injectable()
export class GymRolesGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredRoles = this.reflector.getAllAndOverride<GymRole[]>(
      GYM_ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<GymRoleRequest>();
    const user = req.user;

    if (!user) {
      throw new ForbiddenException('Authentication required');
    }

    // Platform developers (Super Admins) can access any tenant
    if (user.isSuperAdmin) {
      return true;
    }

    // 1. Resolve gymId & optional branchId from route params
    let gymId: string | undefined = req.params?.gymId;
    let branchId: string | undefined = req.params?.branchId;

    const path = (context.switchToHttp().getRequest<{ path?: string; url?: string }>().path ?? '');
    if (!gymId && req.params?.id && path.includes('/machines/')) {
      const machine = await this.prisma.machine.findFirst({
        where: { id: req.params.id },
        select: { gymId: true, branchId: true },
      });

      if (!machine) {
        throw new NotFoundException('Machine not found');
      }
      gymId = machine.gymId;
      branchId = machine.branchId;
    }

    if (!gymId && branchId) {
      const branch = await this.prisma.branch.findFirst({
        where: { id: branchId, deletedAt: null },
        select: { gymId: true },
      });

      if (!branch) {
        throw new NotFoundException('Branch not found');
      }
      gymId = branch.gymId;
    }

    if (!gymId) {
      throw new ForbiddenException('Missing gym or branch context');
    }

    // 2. Fetch user's active membership, roles, and active trainer assignments
    const membership = await this.prisma.gymMembership.findFirst({
      where: {
        userId: user.id,
        gymId,
        status: MembershipAccountStatus.ACTIVE,
      },
      include: {
        gym: { select: { operationalStatus: true } },
        roles: true,
        trainerAssignments: {
          where: { isActive: true },
          select: { id: true, branchId: true },
        },
      },
    });

    if (!membership) {
      throw new ForbiddenException('No active membership in this gym');
    }

    if (membership.gym.operationalStatus !== 'ACTIVE') {
      throw new ForbiddenException(
        `This gym account is currently ${membership.gym.operationalStatus.toLowerCase()}`,
      );
    }

    // 3. Evaluate required roles against tenant & branch scope
    const isAuthorized = requiredRoles.some((requiredRole) => {
      if (requiredRole === GymRole.OWNER) {
        return membership.roles.some((r) => r.role === GymRole.OWNER);
      }

      if (requiredRole === GymRole.MANAGER) {
        return membership.roles.some(
          (r) =>
            r.role === GymRole.MANAGER &&
            (r.branchId === null || (branchId && r.branchId === branchId)),
        );
      }

      if (requiredRole === GymRole.TRAINER) {
        const hasTrainerRole = membership.roles.some(
          (r) => r.role === GymRole.TRAINER,
        );
        if (!hasTrainerRole) return false;

        // Branch-scoped routes require an active TrainerBranchAssignment for that branch
        if (branchId) {
          return membership.trainerAssignments.some(
            (a) => a.branchId === branchId,
          );
        }
        return true;
      }

      return false;
    });

    if (!isAuthorized) {
      throw new ForbiddenException('Insufficient permissions for this action');
    }

    // Attach resolved tenant context for controllers/services
    req.tenant = {
      gymId,
      branchId: branchId ?? null,
      membershipId: membership.id,
    };

    return true;
  }
}
