import { BadRequestException, Injectable } from '@nestjs/common';
import { validateUploadedFile } from '../common/files/file-validation';
import type { StoredFile, UploadedFile } from '../common/files/uploaded-file';
import { UploadThingService } from './uploadthing.service';

@Injectable()
export class MarketplaceFilesService {
  constructor(private readonly storage: UploadThingService) {}

  validateMarketplaceImages(files: UploadedFile[]): void {
    if (!files.length || files.length > 3) {
      throw new BadRequestException('Envia entre uma e três fotografias.');
    }
    for (const file of files)
      validateUploadedFile(file, 10 * 1024 * 1024, false);
  }

  uploadMarketplaceImages(
    files: UploadedFile[],
    operation: string,
  ): Promise<StoredFile[]> {
    this.validateMarketplaceImages(files);
    return this.storage.uploadStoredFiles(files, operation);
  }

  deleteMarketplaceImages(
    images: StoredFile[],
    operation: string,
  ): Promise<void> {
    return this.storage.deleteStoredFiles(
      images.map((image) => image.storageKey),
      operation,
    );
  }

  discardMarketplaceImages(
    images: StoredFile[],
    operation: string,
  ): Promise<void> {
    return this.storage.discardStoredFiles(
      images.map((image) => image.storageKey),
      operation,
    );
  }

  openMarketplaceImage(image: StoredFile, signal?: AbortSignal) {
    return this.storage.openStoredFile(image, signal);
  }
}
