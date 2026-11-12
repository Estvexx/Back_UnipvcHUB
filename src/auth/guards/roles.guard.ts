import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';

import { ROLES_KEY } from '../decorators/roles.decorator';
import type { AppRole } from '../decorators/roles.decorator';
import type { AuthenticatedRequest } from './authentication.guard';

@Injectable()
export class RolesGuard implements CanActivate {
  private readonly audience: string;

  constructor(
    private readonly reflector: Reflector,
    config: ConfigService,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<AppRole[]>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!requiredRoles?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      throw new UnauthorizedException('É necessário iniciar sessão.');
    }

    const resourceAccess = request.user.resource_access as
      Record<string, { roles?: unknown }> | undefined;

    const roles = resourceAccess?.[this.audience]?.roles;

    if (
      !Array.isArray(roles) ||
      !requiredRoles.some((role) => roles.includes(role))
    ) {
      throw new ForbiddenException(
        'Não tens permissão para executar esta operação.',
      );
    }

    return true;
  }
}
