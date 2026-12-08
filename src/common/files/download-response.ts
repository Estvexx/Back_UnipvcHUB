import { StreamableFile } from '@nestjs/common';
import type { StreamableFileOptions } from '@nestjs/common/file-stream/interfaces';
import type { Response } from 'express';
import type { Readable } from 'node:stream';
import { safeDownloadName } from './file-validation';

export function downloadSignal(response: Response): AbortSignal {
  const controller = new AbortController();
  response.once('close', () => controller.abort());
  if (response.destroyed) controller.abort();
  return controller.signal;
}

export function inlineDisposition(originalName: string): string {
  const filename = encodeURIComponent(safeDownloadName(originalName)).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `inline; filename="ficheiro"; filename*=UTF-8''${filename}`;
}

export function streamDownload(
  response: Response,
  stream: Readable,
  options: StreamableFileOptions,
): StreamableFile {
  response.setHeader('X-Content-Type-Options', 'nosniff');
  response.setHeader('Cache-Control', 'private, no-store');
  if (response.destroyed) stream.destroy();
  // Depois de começar a resposta, uma falha tem de interromper o download.
  return new StreamableFile(stream, options).setErrorHandler(() =>
    response.destroy(),
  );
}
