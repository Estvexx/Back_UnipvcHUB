import { ConfigService } from '@nestjs/config';
import { UploadThingService } from '../../../src/services/uploadthing.service';
import { uploadedFile } from '../fixtures';

// Exercita o SDK instalado, mas substitui todo o transporte HTTP e usa um token fictício.
describe('contrato do SDK UploadThing sem conta real', () => {
  const token = Buffer.from(
    JSON.stringify({
      apiKey: 'sk_ficticia_apenas_para_testes',
      appId: 'testapp',
      regions: ['sea1'],
    }),
  ).toString('base64');
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  let service: UploadThingService;

  beforeEach(() => {
    // Esta versão do SDK consulta internamente os seus próprios getters obsoletos.
    jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    fetchMock = jest.spyOn(globalThis, 'fetch').mockImplementation((input) => {
      const url = new URL(input instanceof Request ? input.url : input);
      if (url.hostname === 'sea1.ingest.uploadthing.com') {
        const key = url.pathname.slice(1);
        return Promise.resolve(
          Response.json({
            url: `https://utfs.io/f/${key}`,
            appUrl: `https://testapp.ufs.sh/f/${key}`,
            ufsUrl: `https://testapp.ufs.sh/f/${key}`,
            fileHash: 'hash-ficticio',
          }),
        );
      }
      if (
        url.hostname === 'api.uploadthing.com' &&
        url.pathname === '/v6/deleteFiles'
      ) {
        return Promise.resolve(
          Response.json({ success: true, deletedCount: 1 }),
        );
      }
      return Promise.reject(
        new Error('Pedido não previsto; acesso externo bloqueado.'),
      );
    });
    service = new UploadThingService(
      new ConfigService({ UPLOADTHING_TOKEN: token }),
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('envia UTFile e usa o ufsUrl da versão instalada', async () => {
    const files = await service.uploadStoredFiles(
      [uploadedFile()],
      'sdk:upload',
    );
    expect(files).toHaveLength(1);
    expect(files[0].url).toBe(
      `https://testapp.ufs.sh/f/${files[0].storageKey}`,
    );
    expect(files[0].mimeType).toBe('image/png');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('interpreta success e deletedCount da resposta real do SDK', async () => {
    await expect(
      service.deleteStoredFiles(['key'], 'sdk:delete'),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
