import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { ListingsRepository } from '../../../src/repositories/listings.repository';
import { MarketplaceConversationsRepository } from '../../../src/repositories/marketplace-conversations.repository';
import { UsersRepository } from '../../../src/repositories/users.repository';
import { MarketplaceFilesService } from '../../../src/services/marketplace-files.service';
import { ListingsService } from '../../../src/services/listings.service';
import { MarketplaceConversationsService } from '../../../src/services/marketplace-conversations.service';
import { UsersService } from '../../../src/services/users.service';

describe('MarketplaceService', () => {
  const ownerId = new Types.ObjectId();
  const otherId = new Types.ObjectId();
  const listingId = new Types.ObjectId().toString();
  const payload = { sub: 'utilizador' };
  let repository: {
    findListingById: jest.Mock;
    hasListingConversation: jest.Mock;
    updateActiveListing: jest.Mock;
    createConversationMessage: jest.Mock;
  };
  let users: { getOwnProfile: jest.Mock };
  let service: ListingsService;
  let conversationsService: MarketplaceConversationsService;
  let listing: Record<string, unknown>;

  beforeEach(() => {
    listing = {
      _id: listingId,
      ownerId,
      status: 'active',
      kind: 'offer',
      type: 'sale',
      title: 'Calculadora',
      description: 'Descrição',
      category: 'electronics',
      condition: 'good',
      priceCents: 100,
      images: [{
        storageKey: 'imagem',
        url: 'https://test.ufs.sh/f/imagem',
        originalName: 'imagem.png',
        mimeType: 'image/png',
        size: 10,
      }],
      updated_at: new Date(),
    };
    repository = {
      findListingById: jest.fn(() => Promise.resolve(listing)),
      hasListingConversation: jest.fn(() => Promise.resolve(false)),
      updateActiveListing: jest.fn(() => Promise.resolve(listing)),
      createConversationMessage: jest.fn(() => Promise.resolve(null)),
    };
    users = { getOwnProfile: jest.fn(() => Promise.resolve({ _id: otherId })) };
    const usersRepository = {
      findUserDisplayNameById: jest.fn(() =>
        Promise.resolve({ username: 'aluno' }),
      ),
    } as unknown as UsersRepository;
    service = new ListingsService(
      repository as unknown as ListingsRepository,
      repository as unknown as MarketplaceConversationsRepository,
      users as unknown as UsersService,
      usersRepository,
      {} as MarketplaceFilesService,
      { getOrThrow: () => 'api' } as unknown as ConfigService,
    );
    conversationsService = new MarketplaceConversationsService(
      repository as unknown as MarketplaceConversationsRepository,
      repository as unknown as ListingsRepository,
      users as unknown as UsersService,
      usersRepository,
    );
  });

  it('não mostra dados de publicações retiradas', async () => {
    listing.status = 'removed';
    await expect(
      service.findMarketplaceListing(listingId, payload),
    ).rejects.toThrow('Publicação não encontrada.');
  });

  it('limita publicações concluídas ao autor e participantes', async () => {
    listing.status = 'completed';
    await expect(
      service.findMarketplaceListing(listingId, payload),
    ).rejects.toThrow('Publicação não encontrada.');
    repository.hasListingConversation.mockResolvedValue(true);
    await expect(
      service.findMarketplaceListing(listingId, payload),
    ).resolves.toMatchObject({ title: 'Calculadora' });
  });

  it('impede terceiros de editar ou concluir uma publicação', async () => {
    await expect(
      service.updateMarketplaceListing(listingId, payload, { title: 'Novo' }),
    ).rejects.toThrow('permissão');
    await expect(
      service.closeMarketplaceListing(listingId, payload, 'completed'),
    ).rejects.toThrow('permissão');
    expect(repository.updateActiveListing).not.toHaveBeenCalled();
  });

  it('permite ao administrador concluir uma publicação', async () => {
    const admin = {
      ...payload,
      resource_access: { api: { roles: ['admin'] } },
    };
    await service.closeMarketplaceListing(listingId, admin, 'completed');
    expect(repository.updateActiveListing).toHaveBeenCalledWith(listingId, {
      status: 'completed',
    });
  });

  it('valida texto e participação antes de enviar mensagens', async () => {
    await expect(
      conversationsService.sendMarketplaceMessage(
        listingId,
        payload,
        ' '.repeat(10),
      ),
    ).rejects.toThrow();
    await expect(
      conversationsService.sendMarketplaceMessage(
        listingId,
        payload,
        'a'.repeat(501),
      ),
    ).rejects.toThrow();
    await expect(
      conversationsService.sendMarketplaceMessage(listingId, payload, 'Olá'),
    ).rejects.toThrow('Conversa não encontrada.');
    expect(repository.createConversationMessage).toHaveBeenCalledTimes(1);
  });
});
