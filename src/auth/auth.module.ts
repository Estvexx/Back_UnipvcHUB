import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { UsersModule } from '../modules/users.module';
import { AuthenticationGuard } from './guards/authentication.guard';
import { ProfileGuard } from './guards/profile.guard';
import { RolesGuard } from './guards/roles.guard';
import { TokenVerifierService } from './token-verifier.service';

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
