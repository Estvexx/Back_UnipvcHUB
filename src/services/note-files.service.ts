import { randomUUID } from 'node:crypto';
import { mkdir, stat, unlink, writeFile } from 'node:fs/promises';
import { basename, extname, join, resolve } from 'node:path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Types } from 'mongoose';
import type { NoteAttachment } from '../models/note.schema';

export interface UploadedNoteFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class NoteFilesService {
  readonly directory: string;
  readonly maxImages: number;
  readonly maxPdfs: number;
  readonly maxFileBytes: number;
  readonly maxTotalBytes: number;

  constructor(config: ConfigService) {
    this.directory = resolve(
      config.get<string>('NOTES_UPLOAD_DIR') || 'uploads/notes',
    );
    this.maxImages = this.getPositiveIntegerConfig(
      config,
      'NOTES_MAX_IMAGES',
      10,
    );
    this.maxPdfs = this.getPositiveIntegerConfig(config, 'NOTES_MAX_PDFS', 3);
    this.maxFileBytes = this.getPositiveIntegerConfig(
      config,
      'NOTES_MAX_FILE_BYTES',
      10 * 1024 * 1024,
    );
    this.maxTotalBytes = this.getPositiveIntegerConfig(
      config,
      'NOTES_MAX_TOTAL_BYTES',
      50 * 1024 * 1024,
    );
  }

  private getPositiveIntegerConfig(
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

  private detectFileMimeType(buffer: Buffer): string | null {
    if (buffer.subarray(0, 5).equals(Buffer.from('%PDF-')))
      return 'application/pdf';
    if (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    )
      return 'image/jpeg';
    if (
      buffer
        .subarray(0, 8)
        .equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    )
      return 'image/png';
    if (
      buffer.length >= 12 &&
      buffer.toString('ascii', 0, 4) === 'RIFF' &&
      buffer.toString('ascii', 8, 12) === 'WEBP'
    )
      return 'image/webp';
    return null;
  }

  validateNoteFiles(
    files: UploadedNoteFile[],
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
      const type = this.detectFileMimeType(file.buffer);
      const extension = extname(file.originalname).toLowerCase();
      const extensions: Record<string, string[]> = {
        'application/pdf': ['.pdf'],
        'image/jpeg': ['.jpg', '.jpeg'],
        'image/png': ['.png'],
        'image/webp': ['.webp'],
      };
      if (
        !type ||
        type !== file.mimetype ||
        !extensions[type].includes(extension)
      ) {
        throw new BadRequestException(
          'Apenas são aceites ficheiros PDF, JPEG, PNG ou WebP válidos.',
        );
      }
      if (
        file.size < 1 ||
        file.size !== file.buffer.length ||
        file.size > this.maxFileBytes
      ) {
        throw new BadRequestException(
          'O tamanho de um dos ficheiros é inválido ou excede o limite.',
        );
      }
      if (type === 'application/pdf') pdfs++;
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

  async saveNoteFiles(files: UploadedNoteFile[]): Promise<NoteAttachment[]> {
    await mkdir(this.directory, { recursive: true });
    const attachments: NoteAttachment[] = [];
    try {
      for (const file of files) {
        const storageKey = randomUUID();
        await writeFile(join(this.directory, storageKey), file.buffer, {
          flag: 'wx',
          mode: 0o600,
        });
        const originalName =
          Array.from(basename(file.originalname.replace(/\\/g, '/')))
            .filter((char) => {
              const code = char.charCodeAt(0);
              return code >= 32 && code !== 127;
            })
            .slice(0, 255)
            .join('') || 'ficheiro';
        attachments.push({
          id: new Types.ObjectId(),
          originalName,
          mimeType: file.mimetype,
          size: file.size,
          storageKey,
        });
      }
      return attachments;
    } catch (error) {
      await Promise.allSettled(
        attachments.map((attachment) =>
          unlink(join(this.directory, attachment.storageKey)),
        ),
      );
      throw error;
    }
  }

  private resolveNoteFilePath(storageKey: string): string {
    if (
      !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        storageKey,
      )
    ) {
      throw new NotFoundException('Ficheiro não encontrado.');
    }
    return join(this.directory, storageKey);
  }

  async getNoteFilePath(storageKey: string): Promise<string> {
    const path = this.resolveNoteFilePath(storageKey);
    try {
      const info = await stat(path);
      if (!info.isFile())
        throw new NotFoundException('Ficheiro não encontrado.');
      return path;
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        (error as NodeJS.ErrnoException).code === 'ENOENT'
      ) {
        throw new NotFoundException('Ficheiro não encontrado.');
      }
      throw error;
    }
  }

  async deleteNoteFile(storageKey: string): Promise<void> {
    await unlink(this.resolveNoteFilePath(storageKey));
  }
}
