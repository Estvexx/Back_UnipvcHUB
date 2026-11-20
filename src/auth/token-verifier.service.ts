import {
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createRemoteJWKSet, errors, jwtVerify, type JWTPayload } from 'jose';

@Injectable()
export class TokenVerifierService {
  private readonly issuer: string;
  private readonly audience: string;
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(config: ConfigService) {
    this.issuer = config.getOrThrow<string>('KEYCLOAK_ISSUER');
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
    this.jwks = createRemoteJWKSet(
      new URL(`${this.issuer}/protocol/openid-connect/certs`),
      { timeoutDuration: 5000 },
    );
  }

  async verify(token: string): Promise<JWTPayload> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ['RS256'],
      });
      if (payload.typ !== 'Bearer') {
        throw new UnauthorizedException(
          'A sessão é inválida ou expirou. Inicia sessão novamente.',
        );
      }
      return payload;
    } catch (e) {
      if (e instanceof UnauthorizedException) throw e;
      if (e instanceof errors.JWKSTimeout || !(e instanceof errors.JOSEError)) {
        throw new ServiceUnavailableException();
      }
      throw new UnauthorizedException(
        'A sessão é inválida ou expirou. Inicia sessão novamente.',
      );
    }
  }
}
