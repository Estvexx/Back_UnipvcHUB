import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UsersService } from '../../services/users.service';
import { ALLOW_INCOMPLETE_PROFILE_KEY } from '../decorators/allow-incomplete-profile.decorator';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';
import type { AuthenticatedRequest } from './authentication.guard';

@Injectable()
export class ProfileGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly usersService: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    if (this.isPublicRoute(context)) return true;

    const payload = context
      .switchToHttp()
      .getRequest<AuthenticatedRequest>().user;
    if (!payload)
      throw new UnauthorizedException('É necessário iniciar sessão.');

    if (this.usersService.isStaffOrAdmin(payload)) {
      await this.usersService.ensureStaffProfile(payload);
      return true;
    }

    if (this.allowsIncompleteProfile(context)) return true;

    await this.usersService.ensureCompleteStudentProfile(payload);
    return true;
  }

  private isPublicRoute(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }

  private allowsIncompleteProfile(context: ExecutionContext): boolean {
    return (
      this.reflector.getAllAndOverride<boolean>(ALLOW_INCOMPLETE_PROFILE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]) ?? false
    );
  }
}
