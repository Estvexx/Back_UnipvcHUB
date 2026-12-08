import { Module } from '@nestjs/common';
import { TokenVerifierService } from '../auth/token-verifier.service';
import { MarketplaceController } from '../controllers/marketplace.controller';
import { ModelsModule } from '../models/models.module';
import { ListingsRepository } from '../repositories/listings.repository';
import { MarketplaceConversationsRepository } from '../repositories/marketplace-conversations.repository';
import { MarketplaceFilesService } from '../services/marketplace-files.service';
import { ListingsService } from '../services/listings.service';
import { MarketplaceConversationsService } from '../services/marketplace-conversations.service';
import { MarketplaceGateway } from './marketplace.gateway';
import { RepositoriesModule } from './repositories.module';
import { UsersModule } from './users.module';
import { StorageModule } from './storage.module';

@Module({
  imports: [ModelsModule, RepositoriesModule, UsersModule, StorageModule],
  controllers: [MarketplaceController],
  providers: [
    ListingsRepository,
    MarketplaceConversationsRepository,
    MarketplaceFilesService,
    ListingsService,
    MarketplaceConversationsService,
    MarketplaceGateway,
    TokenVerifierService,
  ],
})
export class MarketplaceModule {}
