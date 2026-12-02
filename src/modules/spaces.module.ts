import { Module } from '@nestjs/common';
import { TokenVerifierService } from '../auth/token-verifier.service';
import { SpacesController } from '../controllers/spaces.controller';
import { ModelsModule } from '../models/models.module';
import { SpacesRepository } from '../repositories/spaces.repository';
import { SpacesService } from '../services/spaces.service';
import { RepositoriesModule } from './repositories.module';
import { SpacesGateway } from './spaces.gateway';
import { UsersModule } from './users.module';

@Module({
  imports: [ModelsModule, RepositoriesModule, UsersModule],
  controllers: [SpacesController],
  providers: [
    SpacesRepository,
    SpacesService,
    SpacesGateway,
    TokenVerifierService,
  ],
})
export class SpacesModule {}
