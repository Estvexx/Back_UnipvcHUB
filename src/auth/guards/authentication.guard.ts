import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';
import type { JWTPayload } from 'jose';

import { TokenVerifierService } from '../token-verifier.service';

export interface AuthenticatedRequest extends Request {
  user?: JWTPayload;
}

// verifica o header do authorization
@Injectable()
export class AuthenticationGuard implements CanActivate {
  constructor(private readonly tokenVerifier: TokenVerifierService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    const authorization = request.headers.authorization;

    if (!authorization) {
      throw new UnauthorizedException('É necessário iniciar sessão.');
    }

    const match = /^Bearer\s+(\S+)$/i.exec(authorization);
    console.log(match);

    if (!match) {
      throw new UnauthorizedException(
        'O header Authorization deve usar o formato Bearer <token>.',
      );
    }

    const token = match[1];

    request.user = await this.tokenVerifier.verify(token);

    return true;
  }
}
