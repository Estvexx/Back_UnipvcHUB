import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';

import { AuthenticationGuard } from './guards/authentication.guard';
import { RolesGuard } from './guards/roles.guard';
import { TokenVerifierService } from './token-verifier.service';
import { ProfileGuard } from './guards/profile.guard';
import { UsersModule } from '../modules/users.module';

@Module({
  imports: [ConfigModule, UsersModule],
  providers: [
    TokenVerifierService,
    {
      provide: APP_GUARD,
      useClass: AuthenticationGuard,
    },
    {
      provide: APP_GUARD,
      useClass: RolesGuard,
    },
    {
      provide: APP_GUARD,
      useClass: ProfileGuard,
    },
  ],
})
export class AuthModule {}
