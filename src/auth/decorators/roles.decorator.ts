import { SetMetadata } from '@nestjs/common';

export type AppRole = 'user' | 'admin' | 'staff';

export const ROLES_KEY = 'unipvc:roles';

export const Roles = (...roles: AppRole[]) => SetMetadata(ROLES_KEY, roles);
