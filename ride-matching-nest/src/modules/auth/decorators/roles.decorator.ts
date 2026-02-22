import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: ('RIDER' | 'DRIVER' | 'ADMIN')[]) => SetMetadata(ROLES_KEY, roles);
