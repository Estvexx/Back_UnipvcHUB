import { Readable, type PassThrough } from 'node:stream';
import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import { ZipFile } from 'yazl';
import {
  uniqueDownloadNames,
  validateUploadedFile,
} from '../common/files/file-validation';
import type { UploadedFile } from '../common/files/uploaded-file';
import type { NoteAttachment } from '../models/note.schema';
import { UploadThingService } from './uploadthing.service';

@Injectable()
export class NoteFilesService {
  private readonly logger = new Logger(NoteFilesService.name);
  readonly maxImages: number;
  readonly maxPdfs: number;
  readonly maxFileBytes: number;
  readonly maxTotalBytes: number;

  constructor(
    config: ConfigService,
    private readonly storage: UploadThingService,
  ) {
    this.maxImages = this.getPositiveNoteLimit(config, 'NOTES_MAX_IMAGES', 10);
    this.maxPdfs = this.getPositiveNoteLimit(config, 'NOTES_MAX_PDFS', 3);
    this.maxFileBytes = this.getPositiveNoteLimit(
      config,
      'NOTES_MAX_FILE_BYTES',
      10 * 1024 * 1024,
    );
    this.maxTotalBytes = this.getPositiveNoteLimit(
      config,
      'NOTES_MAX_TOTAL_BYTES',
      50 * 1024 * 1024,
    );
  }

  private getPositiveNoteLimit(
    config: ConfigService,
    key: string,
    fallback: number,
  ): number {
    const raw = config.get<string>(key);
    if (raw === undefined) return fallback;
    if (!/^[1-9]\d*$/.test(raw) || !Number.isSafeInteger(Number(raw))) {
      throw new Error(`${key} deve ser um número inteiro positivo.`);
    }
    return Number(raw);
  }

  validateNoteFiles(
    files: UploadedFile[],
    existing: NoteAttachment[] = [],
  ): void {
    if (!files.length)
      throw new BadRequestException('Envia pelo menos um ficheiro.');
    let images = existing.filter((file) =>
      file.mimeType.startsWith('image/'),
    ).length;
    let pdfs = existing.filter(
      (file) => file.mimeType === 'application/pdf',
    ).length;
    let total = existing.reduce((sum, file) => sum + file.size, 0);
    for (const file of files) {
      validateUploadedFile(file, this.maxFileBytes, true);
      if (file.mimetype === 'application/pdf') pdfs++;
      else images++;
      total += file.size;
    }
    if (
      images > this.maxImages ||
      pdfs > this.maxPdfs ||
      total > this.maxTotalBytes
    ) {
      throw new BadRequestException(
        'Os anexos excedem os limites de quantidade ou tamanho.',
      );
    }
  }

  async uploadNoteFiles(
    files: UploadedFile[],
    operation: string,
    existing: NoteAttachment[] = [],
  ): Promise<NoteAttachment[]> {
    this.validateNoteFiles(files, existing);
    const stored = await this.storage.uploadStoredFiles(files, operation);
    return stored.map((file) => ({ ...file, id: new Types.ObjectId() }));
  }

  deleteNoteFiles(
    attachments: NoteAttachment[],
    operation: string,
  ): Promise<void> {
    return this.storage.deleteStoredFiles(
      attachments.map((file) => file.storageKey),
      operation,
    );
  }

  discardNoteFiles(
    attachments: NoteAttachment[],
    operation: string,
  ): Promise<void> {
    return this.storage.discardStoredFiles(
      attachments.map((file) => file.storageKey),
      operation,
    );
  }

  openNoteFile(
    attachment: NoteAttachment,
    signal?: AbortSignal,
  ): Promise<Readable> {
    return this.storage.openStoredFile(attachment, signal);
  }

  async createNoteArchive(
    attachments: NoteAttachment[],
    signal?: AbortSignal,
  ): Promise<Readable> {
    // Verifica todos os ficheiros antes de enviar headers, sem descarregar os corpos.
    for (const attachment of attachments)
      await this.storage.checkStoredFile(attachment, signal);
    signal?.throwIfAborted();
    const archive = new ZipFile();
    const output = archive.outputStream as PassThrough;
    const controller = new AbortController();
    const combined = AbortSignal.any([
      controller.signal,
      ...(signal ? [signal] : []),
    ]);
    let active: Readable | undefined;
    let failed = false;
    const fail = () => {
      if (failed) return;
      failed = true;
      controller.abort();
      active?.destroy();
      output.destroy(new Error('Não foi possível gerar o ficheiro ZIP.'));
    };
    const cancel = () =>
      archive.emit('error', new Error('Download cancelado.'));
    archive.on('error', fail);
    output.on('error', () => this.logger.warn('Geração do ZIP interrompida.'));
    signal?.addEventListener('abort', cancel, { once: true });
    output.once('close', () => {
      signal?.removeEventListener('abort', cancel);
      if (!output.readableEnded) cancel();
      controller.abort();
    });

    const names = uniqueDownloadNames(
      attachments.map((file) => file.originalName),
    );
    attachments.forEach((attachment, index) => {
      archive.addReadStreamLazy(
        names[index],
        {
          compressionLevel: 1,
          size: attachment.size,
        },
        (callback) => {
          void this.storage.openStoredFile(attachment, combined).then(
            (stream) => {
              if (combined.aborted) {
                stream.destroy();
                callback(new Error('Download cancelado.'), Readable.from([]));
                return;
              }
              active = stream;
              stream.once('close', () => {
                if (active === stream) active = undefined;
              });
              stream.once('error', () =>
                archive.emit('error', new Error('Falha na leitura do anexo.')),
              );
              callback(null, stream);
            },
            () =>
              callback(
                new Error('Não foi possível obter o anexo.'),
                Readable.from([]),
              ),
          );
        },
      );
    });
    archive.end();
    if (signal?.aborted) cancel();
    return output;
  }
}
