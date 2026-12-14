import { SetMetadata } from '@nestjs/common';
import { GymRole } from '../generated/prisma/client';

export const GYM_ROLES_KEY = 'gym_roles';

export const GymRoles = (...roles: GymRole[]) =>
  SetMetadata(GYM_ROLES_KEY, roles);