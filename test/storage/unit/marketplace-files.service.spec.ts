import { MarketplaceFilesService } from '../../../src/services/marketplace-files.service';
import { UploadThingService } from '../../../src/services/uploadthing.service';
import { storedFile, uploadedFile } from '../fixtures';

describe('MarketplaceFilesService', () => {
  const storage = {
    uploadStoredFiles: jest.fn().mockResolvedValue([storedFile()]),
    deleteStoredFiles: jest.fn(),
    discardStoredFiles: jest.fn(),
    openStoredFile: jest.fn(),
  };
  const service = new MarketplaceFilesService(
    storage as unknown as UploadThingService,
  );
  beforeEach(() => jest.clearAllMocks());

  it('aceita uma a três imagens e partilha os metadados necessários', async () => {
    await expect(
      service.uploadMarketplaceImages([uploadedFile()], 'upload:teste'),
    ).resolves.toEqual([storedFile()]);
    expect(() =>
      service.validateMarketplaceImages(
        Array.from({ length: 3 }, () => uploadedFile()),
      ),
    ).not.toThrow();
  });

  it.each([0, 4])(
    'recusa %i imagens antes de contactar o fornecedor',
    async (count) => {
      await expect(
        (async () =>
          service.uploadMarketplaceImages(
            Array.from({ length: count }, () => uploadedFile()),
            'upload:teste',
          ))(),
      ).rejects.toThrow('uma e três');
      expect(storage.uploadStoredFiles).not.toHaveBeenCalled();
    },
  );

  it('recusa PDFs, conteúdo inválido e imagens com mais de 10 MiB', () => {
    for (const file of [
      uploadedFile({
        originalname: 'a.pdf',
        mimetype: 'application/pdf',
        buffer: Buffer.from('%PDF-1.4'),
        size: 8,
      }),
      uploadedFile({ originalname: 'a.html' }),
      uploadedFile({ buffer: Buffer.alloc(10 * 1024 * 1024 + 1) }),
    ])
      expect(() => service.validateMarketplaceImages([file])).toThrow();
  });

  it('centraliza leitura e limpeza no fornecedor, sem pressupostos de UUID ou extensão da chave', async () => {
    const image = storedFile({ storageKey: 'chave_sem_extensao' });
    const signal = new AbortController().signal;
    await service.openMarketplaceImage(image, signal);
    await service.deleteMarketplaceImages([image], 'delete:teste');
    await service.discardMarketplaceImages([image], 'rollback:teste');
    expect(storage.openStoredFile).toHaveBeenCalledWith(image, signal);
    expect(storage.deleteStoredFiles).toHaveBeenCalledWith(
      ['chave_sem_extensao'],
      'delete:teste',
    );
    expect(storage.discardStoredFiles).toHaveBeenCalledWith(
      ['chave_sem_extensao'],
      'rollback:teste',
    );
  });
});
