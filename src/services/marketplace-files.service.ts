import { randomUUID } from 'node:crypto';
import { mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { extname, join, resolve } from 'node:path';
import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { UploadedNoteFile } from './note-files.service';

@Injectable()
export class MarketplaceFilesService {
  private readonly directory: string;
  constructor(config: ConfigService) {
    this.directory = resolve(
      config.get<string>('MARKETPLACE_UPLOAD_DIR') || 'uploads/marketplace',
    );
  }

  validateMarketplaceImages(files: UploadedNoteFile[]) {
    if (!files.length || files.length > 3)
      throw new BadRequestException('Envia entre uma e três fotografias.');
    for (const file of files) {
      const b = file.buffer;
      const ext = extname(file.originalname).toLowerCase();
      const jpeg =
        b.length >= 3 && b[0] === 255 && b[1] === 216 && b[2] === 255;
      const png = b
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
      const webp =
        b.length >= 12 &&
        b.toString('ascii', 0, 4) === 'RIFF' &&
        b.toString('ascii', 8, 12) === 'WEBP';
      if (
        !(
          (jpeg &&
            file.mimetype === 'image/jpeg' &&
            ['.jpg', '.jpeg'].includes(ext)) ||
          (png && file.mimetype === 'image/png' && ext === '.png') ||
          (webp && file.mimetype === 'image/webp' && ext === '.webp')
        )
      )
        throw new BadRequestException(
          'Apenas são aceites fotografias JPEG, PNG ou WebP válidas.',
        );
      if (
        file.size !== b.length ||
        file.size < 1 ||
        file.size > 10 * 1024 * 1024
      )
        throw new BadRequestException('O tamanho da fotografia é inválido.');
    }
  }

  async saveMarketplaceImages(files: UploadedNoteFile[]) {
    this.validateMarketplaceImages(files);
    await mkdir(this.directory, { recursive: true });
    const keys: string[] = [];
    try {
      for (const file of files) {
        const key = `${randomUUID()}${extname(file.originalname).toLowerCase()}`;
        await writeFile(join(this.directory, key), file.buffer, {
          flag: 'wx',
          mode: 0o600,
        });
        keys.push(key);
      }
      return keys;
    } catch (error) {
      await this.deleteMarketplaceImages(keys);
      throw error;
    }
  }

  async deleteMarketplaceImages(keys: string[]) {
    await Promise.allSettled(keys.map((key) => unlink(this.imagePath(key))));
  }

  private imagePath(key: string) {
    if (!/^[0-9a-f-]{36}\.(jpg|jpeg|png|webp)$/i.test(key))
      throw new NotFoundException('Fotografia não encontrada.');
    return join(this.directory, key);
  }

  async readMarketplaceImage(key: string) {
    try {
      const buffer = await readFile(this.imagePath(key));
      const ext = extname(key);
      return {
        buffer,
        mime:
          ext === '.png'
            ? 'image/png'
            : ext === '.webp'
              ? 'image/webp'
              : 'image/jpeg',
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT')
        throw new NotFoundException('Fotografia não encontrada.');
      throw error;
    }
  }
}
