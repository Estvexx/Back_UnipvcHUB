import { BadGatewayException, Logger, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UTApi, UTFile } from 'uploadthing/server';
import { UploadThingService } from '../../../src/services/uploadthing.service';
import { png, storedFile, uploadedFile } from '../fixtures';

jest.mock('uploadthing/server', () => ({
  UTApi: jest.fn(),
  UTFile: jest.fn(
    (parts: BlobPart[], name: string, options: FilePropertyBag) =>
      new File(parts, name, options),
  ),
}));

describe('UploadThingService, sem fornecedor real', () => {
  let service: UploadThingService;
  let sdk: { uploadFiles: jest.Mock; deleteFiles: jest.Mock };
  let fetchMock: jest.SpiedFunction<typeof fetch>;
  let log: jest.SpyInstance;

  beforeEach(() => {
    sdk = {
      uploadFiles: jest.fn().mockResolvedValue({
        data: { key: 'key.png', ufsUrl: 'https://testapp.ufs.sh/f/key.png' },
        error: null,
      }),
      deleteFiles: jest
        .fn()
        .mockResolvedValue({ success: true, deletedCount: 1 }),
    };
    jest.mocked(UTApi).mockImplementation(() => sdk as unknown as UTApi);
    fetchMock = jest
      .spyOn(globalThis, 'fetch')
      .mockRejectedValue(new Error('Rede bloqueada no teste.'));
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    log = jest
      .spyOn(Logger.prototype, 'error')
      .mockImplementation(() => undefined);
    service = new UploadThingService(
      new ConfigService({ UPLOADTHING_TOKEN: 'segredo-de-teste' }),
    );
  });

  afterEach(() => jest.restoreAllMocks());

  it('usa UTFile e guarda a chave e URL estável, sem guardar o token', async () => {
    const files = await service.uploadStoredFiles(
      [uploadedFile({ originalname: '../a.png' })],
      'upload:teste',
    );
    expect(files).toEqual([
      storedFile({
        storageKey: 'key.png',
        originalName: 'a.png',
      }),
    ]);
    expect(UTFile).toHaveBeenLastCalledWith([expect.any(Uint8Array)], 'a.png', {
      type: 'image/png',
    });
    expect(JSON.stringify(files)).not.toContain('segredo-de-teste');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['resultado de erro', 'exceção'])(
    'compensa um upload parcial: %s',
    async (mode) => {
      sdk.uploadFiles.mockResolvedValueOnce({
        data: { key: 'primeiro', ufsUrl: 'https://testapp.ufs.sh/f/primeiro' },
        error: null,
      });
      if (mode === 'exceção')
        sdk.uploadFiles.mockRejectedValueOnce(new Error('segredo-de-teste'));
      else
        sdk.uploadFiles.mockResolvedValueOnce({
          data: null,
          error: { message: 'segredo-de-teste' },
        });
      await expect(
        service.uploadStoredFiles(
          [uploadedFile(), uploadedFile()],
          'upload:parcial',
        ),
      ).rejects.toBeInstanceOf(BadGatewayException);
      expect(sdk.deleteFiles).toHaveBeenCalledWith('primeiro');
      expect(JSON.stringify(log.mock.calls)).not.toContain('segredo-de-teste');
    },
  );

  it('compensa também uma resposta com URL inesperado', async () => {
    sdk.uploadFiles.mockResolvedValue({
      data: { key: 'key', ufsUrl: 'https://evil.example/f/key' },
      error: null,
    });
    await expect(
      service.uploadStoredFiles([uploadedFile()], 'upload:invalido'),
    ).rejects.toThrow();
    expect(sdk.deleteFiles).toHaveBeenCalledWith('key');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('regista limpeza parcial, tenta as outras chaves e comunica o commit já aplicado', async () => {
    sdk.deleteFiles
      .mockResolvedValueOnce({ success: false, deletedCount: 0 })
      .mockRejectedValueOnce(new Error('segredo-de-teste'))
      .mockResolvedValueOnce({ success: true, deletedCount: 1 });
    await expect(
      service.deleteStoredFiles(['a', 'b', 'c', 'a'], 'delete:teste'),
    ).rejects.toThrow('A alteração foi guardada');
    expect(sdk.deleteFiles).toHaveBeenCalledTimes(3);
    const entries = log.mock.calls as [string][];
    expect(JSON.parse(entries[0][0]) as unknown).toMatchObject({
      operation: 'delete:teste',
      pendingStorageKeys: ['a', 'b'],
    });
    expect(JSON.stringify(log.mock.calls)).not.toContain('segredo-de-teste');
  });

  it('não mascara o erro original durante compensação e aceita eliminações repetidas', async () => {
    sdk.deleteFiles.mockRejectedValueOnce(new Error());
    await expect(
      service.discardStoredFiles(['a'], 'rollback:teste'),
    ).resolves.toBeUndefined();
    expect(log).toHaveBeenCalled();
    sdk.deleteFiles.mockResolvedValue({ success: true, deletedCount: 0 });
    await expect(
      service.deleteStoredFiles(['a'], 'delete:teste'),
    ).resolves.toBeUndefined();
  });

  it.each([
    'https://evil.example/f/uploadthing_key.png',
    'http://testapp.ufs.sh/f/uploadthing_key.png',
    'https://user:pass@testapp.ufs.sh/f/uploadthing_key.png',
    'https://testapp.ufs.sh/f/outra-chave',
    'https://testapp.ufs.sh/f/uploadthing_key.png?signature=temporaria',
    'https://testapp.ufs.sh.evil.example/f/uploadthing_key.png',
  ])('recusa referências remotas arbitrárias: %s', async (url) => {
    await expect(
      service.openStoredFile(storedFile({ url })),
    ).rejects.toBeInstanceOf(BadGatewayException);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('lê por stream sem enviar credenciais nem seguir redirecionamentos', async () => {
    fetchMock.mockResolvedValue(
      new Response(png, {
        headers: {
          'content-type': 'image/png',
          'content-length': String(png.length),
        },
      }),
    );
    const stream = await service.openStoredFile(storedFile());
    const chunks: Buffer[] = [];
    for await (const chunk of stream)
      chunks.push(Buffer.from(chunk as Uint8Array));
    expect(Buffer.concat(chunks)).toEqual(png);
    expect(fetchMock).toHaveBeenCalledWith(
      new URL(storedFile().url),
      expect.objectContaining({ method: 'GET', redirect: 'error' }),
    );
    const options = fetchMock.mock.calls[0][1];
    expect(options?.headers).toEqual({ 'Accept-Encoding': 'identity' });
    expect(options?.signal).toBeInstanceOf(AbortSignal);
    expect(JSON.stringify(options)).not.toContain('segredo-de-teste');
  });

  it.each([404, 403, 500, 302])(
    'trata HTTP %i sem expor detalhes remotos',
    async (status) => {
      fetchMock.mockResolvedValue(new Response(null, { status }));
      await expect(service.openStoredFile(storedFile())).rejects.toBeInstanceOf(
        status === 404 ? NotFoundException : BadGatewayException,
      );
    },
  );

  it.each<Record<string, string>>([
    { 'content-type': 'text/html' },
    { 'content-type': 'image/png', 'content-length': '999' },
  ])(
    'rejeita MIME ou tamanho inesperados antes de responder: %o',
    async (headers) => {
      fetchMock.mockResolvedValue(new Response(png, { headers }));
      await expect(service.openStoredFile(storedFile())).rejects.toBeInstanceOf(
        BadGatewayException,
      );
    },
  );

  it.each([1, png.length + 1])(
    'interrompe corpos com tamanho diferente dos metadados: %i',
    async (size) => {
      fetchMock.mockResolvedValue(
        new Response(png, { headers: { 'content-type': 'image/png' } }),
      );
      const stream = await service.openStoredFile(storedFile({ size }));
      await expect(
        (async () => {
          for await (const chunk of stream) {
            void chunk;
          }
        })(),
      ).rejects.toThrow('Não foi possível ler');
    },
  );

  it('propaga cancelamento ao fetch, incluindo durante a leitura do corpo', async () => {
    const cancel = jest.fn();
    fetchMock.mockImplementation((_url, init) => {
      const body = new ReadableStream<Uint8Array>({
        start(controller) {
          init?.signal?.addEventListener(
            'abort',
            () => {
              cancel();
              controller.error(new Error('segredo-de-teste'));
            },
            { once: true },
          );
        },
      });
      return Promise.resolve(
        new Response(body, { headers: { 'content-type': 'image/png' } }),
      );
    });
    const abort = new AbortController();
    const stream = await service.openStoredFile(storedFile(), abort.signal);
    const reading = (async () => {
      for await (const chunk of stream) {
        void chunk;
      }
    })();
    abort.abort();
    await expect(reading).rejects.toThrow('Não foi possível ler');
    expect(cancel).toHaveBeenCalledTimes(1);
  });

  it('faz preflight com HEAD e recusa token vazio', async () => {
    fetchMock.mockResolvedValue(
      new Response(null, { headers: { 'content-type': 'image/png' } }),
    );
    await service.checkStoredFile(storedFile());
    expect(fetchMock.mock.calls[0][1]?.method).toBe('HEAD');
    expect(
      () =>
        new UploadThingService(new ConfigService({ UPLOADTHING_TOKEN: '' })),
    ).toThrow('Define UPLOADTHING_TOKEN');
  });

  it('trata timeouts de rede como falhas controladas, sem esperar por um serviço real', async () => {
    const timeout = new AbortController();
    jest.spyOn(AbortSignal, 'timeout').mockReturnValue(timeout.signal);
    fetchMock.mockImplementation(
      (_input, init) =>
        new Promise((_resolve, reject) => {
          init?.signal?.addEventListener(
            'abort',
            () => reject(new Error('Timeout.')),
            { once: true },
          );
        }),
    );
    const opening = service.openStoredFile(storedFile());
    timeout.abort();
    await expect(opening).rejects.toBeInstanceOf(BadGatewayException);
  });

  it('conta os bytes descodificados se o CDN ignorar Accept-Encoding: identity', async () => {
    fetchMock.mockResolvedValue(
      new Response(png, {
        headers: {
          'content-type': 'image/png',
          'content-encoding': 'gzip',
          'content-length': '10',
        },
      }),
    );
    const stream = await service.openStoredFile(storedFile());
    const chunks: Buffer[] = [];
    for await (const chunk of stream)
      chunks.push(Buffer.from(chunk as Uint8Array));
    expect(Buffer.concat(chunks)).toEqual(png);
  });
});
