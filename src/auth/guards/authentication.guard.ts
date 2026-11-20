import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { JWTPayload } from 'jose';
import { Reflector } from '@nestjs/core';

import { TokenVerifierService } from '../token-verifier.service';
import { IS_PUBLIC_KEY } from '../decorators/public.decorator';

export interface AuthenticatedRequest extends Request {
  user?: JWTPayload;
}

// verifica o header do authorization
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(
    private readonly tokenVerifier: TokenVerifierService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(), // método
      context.getClass(), // controller
    ]);
    if (isPublic) {
      return true;
    }
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException(
        'Inicia sessão ou cria uma conta para continuar.',
      );
    }

    const match = /^Bearer\s+(\S+)$/i.exec(authorization);

    if (!match) {
      throw new UnauthorizedException(
        'Inicia sessão ou cria uma conta para continuar.',
      );
    }

    const token = match[1];

    request.user = await this.tokenVerifier.verify(token);

    return true;
  }
}
