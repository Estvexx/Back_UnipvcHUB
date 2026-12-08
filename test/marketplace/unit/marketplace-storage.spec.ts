import { BadGatewayException, ConflictException } from '@nestjs/common';
import { Types } from 'mongoose';
import { ListingsService } from '../../../src/services/listings.service';
import { storedFile, uploadedFile } from '../../storage/fixtures';

describe('Marketplace: persistência e compensação de imagens', () => {
  const ownerId = new Types.ObjectId();
  const payload = { sub: 'autor' };
  const dto = {
    title: 'Calculadora',
    description: 'Descrição',
    category: 'electronics',
    kind: 'offer' as const,
    type: 'sale' as const,
    condition: 'good',
    priceCents: 100,
  };
  let listing: ReturnType<typeof makeListing>;
  function makeListing() {
    return {
      ...dto,
      _id: new Types.ObjectId(),
      ownerId,
      status: 'active',
      images: [storedFile({ storageKey: 'antiga' })],
      created_at: new Date(),
      updated_at: new Date(),
    };
  }
  let repository: {
    createListing: jest.Mock;
    findListingById: jest.Mock;
    updateActiveListing: jest.Mock;
  };
  let files: {
    uploadMarketplaceImages: jest.Mock;
    discardMarketplaceImages: jest.Mock;
    deleteMarketplaceImages: jest.Mock;
    openMarketplaceImage: jest.Mock;
  };
  let users: { getOwnProfile: jest.Mock };
  let usersRepository: { findUserDisplayNameById: jest.Mock };
  let service: ListingsService;
  beforeEach(() => {
    listing = makeListing();
    repository = {
      createListing: jest.fn().mockResolvedValue(listing),
      findListingById: jest.fn().mockResolvedValue(listing),
      updateActiveListing: jest.fn().mockResolvedValue(listing),
    };
    files = {
      uploadMarketplaceImages: jest
        .fn()
        .mockResolvedValue([storedFile({ storageKey: 'nova' })]),
      discardMarketplaceImages: jest.fn().mockResolvedValue(undefined),
      deleteMarketplaceImages: jest.fn().mockResolvedValue(undefined),
      openMarketplaceImage: jest.fn().mockResolvedValue('stream'),
    };
    users = { getOwnProfile: jest.fn().mockResolvedValue({ _id: ownerId }) };
    usersRepository = {
      findUserDisplayNameById: jest
        .fn()
        .mockResolvedValue({ username: 'autor' }),
    };
    service = new ListingsService(
      repository as never,
      { hasListingConversation: jest.fn().mockResolvedValue(false) } as never,
      users as never,
      usersRepository as never,
      files as never,
      { getOrThrow: () => 'api' } as never,
    );
  });

  it('compensa a criação quando MongoDB falha', async () => {
    const error = new Error('Falha MongoDB.');
    repository.createListing.mockRejectedValue(error);
    await expect(
      service.createMarketplaceListing(payload, dto, [uploadedFile()]),
    ).rejects.toBe(error);
    expect(files.discardMarketplaceImages).toHaveBeenCalledWith(
      [storedFile({ storageKey: 'nova' })],
      `createMarketplaceListing:${ownerId.toString()}`,
    );
  });

  it('não elimina imagens já associadas se a construção da resposta falhar', async () => {
    usersRepository.findUserDisplayNameById.mockRejectedValue(
      new Error('Falha na leitura do autor.'),
    );
    await expect(
      service.createMarketplaceListing(payload, dto, [uploadedFile()]),
    ).rejects.toThrow();
    expect(repository.createListing).toHaveBeenCalled();
    expect(files.discardMarketplaceImages).not.toHaveBeenCalled();
  });

  it('pedidos não enviam imagens e recusam fotografias antes de contactar o fornecedor', async () => {
    const request = {
      ...dto,
      kind: 'request' as const,
      condition: undefined,
      priceCents: undefined,
    };
    await expect(
      service.createMarketplaceListing(payload, request, [uploadedFile()]),
    ).rejects.toThrow('não aceitam');
    await service.createMarketplaceListing(payload, request, []);
    expect(files.uploadMarketplaceImages).not.toHaveBeenCalled();
  });

  it('nega a terceiros a substituição antes do upload', async () => {
    users.getOwnProfile.mockResolvedValue({ _id: new Types.ObjectId() });
    await expect(
      service.replaceMarketplaceImages('listing', payload, [uploadedFile()]),
    ).rejects.toThrow('permissão');
    expect(files.uploadMarketplaceImages).not.toHaveBeenCalled();
  });

  it('não envia imagens para publicações concluídas ou retiradas', async () => {
    for (const status of ['completed', 'removed']) {
      listing.status = status;
      await expect(
        service.replaceMarketplaceImages('listing', payload, [uploadedFile()]),
      ).rejects.toThrow('não encontrada');
    }
    expect(files.uploadMarketplaceImages).not.toHaveBeenCalled();
  });

  it('compensa imagens novas em conflitos, preservando as antigas', async () => {
    repository.updateActiveListing.mockResolvedValue(null);
    await expect(
      service.replaceMarketplaceImages('listing', payload, [uploadedFile()]),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.updateActiveListing).toHaveBeenCalledWith(
      'listing',
      { images: [storedFile({ storageKey: 'nova' })] },
      listing.images,
    );
    expect(files.discardMarketplaceImages).toHaveBeenCalledWith(
      [storedFile({ storageKey: 'nova' })],
      'replaceMarketplaceImages:listing',
    );
    expect(files.deleteMarketplaceImages).not.toHaveBeenCalled();
  });

  it('uma falha ao apagar imagens antigas nunca elimina as novas após commit', async () => {
    files.deleteMarketplaceImages.mockImplementation(() => {
      expect(repository.updateActiveListing).toHaveBeenCalled();
      return Promise.reject(new BadGatewayException('Limpeza pendente.'));
    });
    await expect(
      service.replaceMarketplaceImages('listing', payload, [uploadedFile()]),
    ).rejects.toThrow('pendente');
    expect(files.deleteMarketplaceImages).toHaveBeenCalledWith(
      listing.images,
      'replaceMarketplaceImages:listing',
    );
    expect(files.discardMarketplaceImages).not.toHaveBeenCalled();
  });

  it('mantém visibilidade e usa o MIME guardado, não a extensão da chave', async () => {
    listing.images = [storedFile({ storageKey: 'chave_sem_extensao' })];
    await expect(
      service.readMarketplaceImage('listing', -1, payload),
    ).rejects.toThrow('não encontrada');
    const signal = new AbortController().signal;
    await expect(
      service.readMarketplaceImage('listing', 0, payload, signal),
    ).resolves.toEqual({
      stream: 'stream',
      mime: 'image/png',
      size: listing.images[0].size,
    });
    expect(files.openMarketplaceImage).toHaveBeenCalledWith(
      listing.images[0],
      signal,
    );
    listing.status = 'removed';
    await expect(
      service.readMarketplaceImage('listing', 0, payload),
    ).rejects.toThrow('não encontrada');
    expect(files.openMarketplaceImage).toHaveBeenCalledTimes(1);
  });

  it('retirar uma publicação mantém as imagens e o contrato existente', async () => {
    await service.closeMarketplaceListing('listing', payload, 'removed');
    expect(repository.updateActiveListing).toHaveBeenCalledWith('listing', {
      status: 'removed',
    });
    expect(files.deleteMarketplaceImages).not.toHaveBeenCalled();
  });
});
