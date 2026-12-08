import { once } from 'node:events';
import { PassThrough, Readable } from 'node:stream';
import { BadRequestException, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NoteFilesService } from '../../../src/services/note-files.service';
import { UploadThingService } from '../../../src/services/uploadthing.service';
import { noteAttachment, png, storedFile, uploadedFile } from '../fixtures';
import { readZip } from '../read-zip';

describe('NoteFilesService', () => {
  let service: NoteFilesService;
  let storage: {
    uploadStoredFiles: jest.Mock;
    deleteStoredFiles: jest.Mock;
    discardStoredFiles: jest.Mock;
    openStoredFile: jest.Mock;
    checkStoredFile: jest.Mock;
  };
  beforeEach(() => {
    storage = {
      uploadStoredFiles: jest.fn().mockResolvedValue([storedFile()]),
      deleteStoredFiles: jest.fn().mockResolvedValue(undefined),
      discardStoredFiles: jest.fn().mockResolvedValue(undefined),
      openStoredFile: jest
        .fn()
        .mockImplementation(() => Promise.resolve(Readable.from([png]))),
      checkStoredFile: jest.fn().mockResolvedValue(undefined),
    };
    service = new NoteFilesService(
      new ConfigService({}),
      storage as unknown as UploadThingService,
    );
    jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => jest.restoreAllMocks());

  it('valida antes de enviar e cria IDs independentes das chaves do fornecedor', async () => {
    const result = await service.uploadNoteFiles(
      [uploadedFile()],
      'create:teste',
    );
    expect(result[0].id.toString()).toMatch(/^[a-f0-9]{24}$/);
    expect(result[0]).toMatchObject(storedFile());
    await expect(
      service.uploadNoteFiles([], 'create:teste'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.uploadStoredFiles).toHaveBeenCalledTimes(1);
  });

  it.each([
    ['NOTES_MAX_IMAGES', '0'],
    ['NOTES_MAX_PDFS', '-1'],
    ['NOTES_MAX_FILE_BYTES', '1.5'],
    ['NOTES_MAX_TOTAL_BYTES', 'x'],
  ])('rejeita configuração inválida: %s=%s', (key, value) => {
    expect(
      () =>
        new NoteFilesService(
          new ConfigService({ [key]: value }),
          storage as unknown as UploadThingService,
        ),
    ).toThrow('inteiro positivo');
  });

  it('conta anexos existentes nos limites de imagens, PDFs e tamanho total', () => {
    const limited = new NoteFilesService(
      new ConfigService({
        NOTES_MAX_IMAGES: '1',
        NOTES_MAX_PDFS: '1',
        NOTES_MAX_TOTAL_BYTES: String(png.length + 1),
      }),
      storage as unknown as UploadThingService,
    );
    expect(() =>
      limited.validateNoteFiles([uploadedFile()], [noteAttachment()]),
    ).toThrow('limites');
    const pdf = uploadedFile({
      originalname: 'a.pdf',
      mimetype: 'application/pdf',
      buffer: Buffer.from('%PDF-1.4'),
      size: 8,
    });
    expect(() =>
      limited.validateNoteFiles(
        [pdf],
        [
          noteAttachment({
            mimeType: 'application/pdf',
            size: 8,
          }),
        ],
      ),
    ).toThrow('limites');
    expect(() => limited.validateNoteFiles([pdf], [noteAttachment()])).toThrow(
      'limites',
    );
  });

  it('produz um ZIP válido com nomes seguros, conteúdo e streams sequenciais', async () => {
    let active = 0;
    let maxActive = 0;
    storage.openStoredFile.mockImplementation(() => {
      maxActive = Math.max(maxActive, ++active);
      const stream = Readable.from([png]);
      stream.once('end', () => active--);
      return Promise.resolve(stream);
    });
    const attachments = [
      noteAttachment({ originalName: '../../a.png' }),
      noteAttachment({ originalName: 'A.png', storageKey: 'segunda.png' }),
    ];
    const stream = await service.createNoteArchive(attachments);
    const chunks: Buffer[] = [];
    for await (const chunk of stream)
      chunks.push(Buffer.from(chunk as Uint8Array));
    const result = readZip(Buffer.concat(chunks));
    expect(result.map((entry) => entry.name)).toEqual(['a.png', 'A (2).png']);
    expect(result.map((entry) => entry.content)).toEqual([png, png]);
    expect(maxActive).toBe(1);
    expect(storage.checkStoredFile).toHaveBeenCalledTimes(2);
  });

  it('faz download individual como ZIP com uma entrada', async () => {
    const stream = await service.createNoteArchive([noteAttachment()]);
    const chunks: Buffer[] = [];
    for await (const chunk of stream)
      chunks.push(Buffer.from(chunk as Uint8Array));
    expect(readZip(Buffer.concat(chunks))).toEqual([
      { name: 'imagem.png', content: png },
    ]);
  });

  it('recusa ficheiros indisponíveis antes de começar o ZIP', async () => {
    storage.checkStoredFile.mockRejectedValue(new Error('Ficheiro ausente.'));
    await expect(service.createNoteArchive([noteAttachment()])).rejects.toThrow(
      'ausente',
    );
    expect(storage.openStoredFile).not.toHaveBeenCalled();
  });

  it('interrompe o ZIP em falhas de abertura ou de leitura', async () => {
    storage.openStoredFile.mockResolvedValue(
      Readable.from(
        (function* () {
          yield png.subarray(0, 1);
          throw new Error('Falha simulada.');
        })(),
      ),
    );
    const stream = await service.createNoteArchive([
      noteAttachment(),
      noteAttachment(),
    ]);
    await expect(
      (async () => {
        for await (const chunk of stream) {
          void chunk;
        }
      })(),
    ).rejects.toThrow('ZIP');
    expect(storage.openStoredFile).toHaveBeenCalledTimes(1);

    storage.openStoredFile.mockRejectedValue(new Error('Falha ao abrir.'));
    const unavailable = await service.createNoteArchive([noteAttachment()]);
    await expect(
      (async () => {
        for await (const chunk of unavailable) {
          void chunk;
        }
      })(),
    ).rejects.toThrow('ZIP');
  });

  it('cancela uma abertura remota pendente e não abre o próximo anexo', async () => {
    let remoteSignal: AbortSignal | undefined;
    storage.openStoredFile.mockImplementation((_file, signal: AbortSignal) => {
      remoteSignal = signal;
      return new Promise((_resolve, reject) => {
        signal.addEventListener(
          'abort',
          () => reject(new Error('Cancelado.')),
          { once: true },
        );
      });
    });
    const stream = await service.createNoteArchive([
      noteAttachment(),
      noteAttachment(),
    ]);
    const closed = once(stream, 'close');
    stream.destroy();
    await closed;
    expect(remoteSignal?.aborted).toBe(true);
    expect(storage.openStoredFile).toHaveBeenCalledTimes(1);
  });

  it('elimina ou compensa apenas as chaves dos anexos indicados', async () => {
    const attachment = noteAttachment();
    await service.deleteNoteFiles([attachment], 'delete:teste');
    await service.discardNoteFiles([attachment], 'rollback:teste');
    expect(storage.deleteStoredFiles).toHaveBeenCalledWith(
      [attachment.storageKey],
      'delete:teste',
    );
    expect(storage.discardStoredFiles).toHaveBeenCalledWith(
      [attachment.storageKey],
      'rollback:teste',
    );
  });

  it('destrói o stream ativo ao fechar o ZIP e não abre o anexo seguinte', async () => {
    const active = new PassThrough();
    storage.openStoredFile.mockResolvedValue(active);
    const stream = await service.createNoteArchive([
      noteAttachment(),
      noteAttachment(),
    ]);
    stream.resume();
    active.write(png.subarray(0, 1));
    const closed = once(stream, 'close');
    stream.destroy();
    await closed;
    expect(active.destroyed).toBe(true);
    expect(storage.openStoredFile).toHaveBeenCalledTimes(1);
  });
});
