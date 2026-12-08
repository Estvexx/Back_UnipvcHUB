import { posix } from 'node:path';
import { BadRequestException } from '@nestjs/common';
import type { UploadedFile } from './uploaded-file';

const extensions: Record<string, readonly string[]> = {
  'application/pdf': ['.pdf'],
  'image/jpeg': ['.jpg', '.jpeg'],
  'image/png': ['.png'],
  'image/webp': ['.webp'],
};

function detectFileMimeType(buffer: Buffer): string | undefined {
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
    buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  )
    return 'image/png';
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  )
    return 'image/webp';
}

export function validateUploadedFile(
  file: UploadedFile,
  maxBytes: number,
  allowPdf: boolean,
): void {
  if (
    !Number.isSafeInteger(file.size) ||
    file.size < 1 ||
    file.size !== file.buffer.length ||
    file.size > maxBytes
  )
    throw new BadRequestException(
      'O tamanho do ficheiro é inválido ou excede o limite.',
    );

  const mime = detectFileMimeType(file.buffer);
  const extension = posix
    .extname(file.originalname.replace(/\\/g, '/'))
    .toLowerCase();
  if (
    !mime ||
    mime !== file.mimetype ||
    (!allowPdf && mime === 'application/pdf') ||
    !extensions[mime].includes(extension)
  )
    throw new BadRequestException(
      allowPdf
        ? 'Apenas são aceites ficheiros PDF, JPEG, PNG ou WebP válidos.'
        : 'Apenas são aceites fotografias JPEG, PNG ou WebP válidas.',
    );
}

export function safeDownloadName(name: string): string {
  const filename = posix
    .basename(name.replace(/\\/g, '/'))
    .replace(/^[a-zA-Z]:/, '');
  const safe = Array.from(filename)
    .filter((char) => {
      const code = char.codePointAt(0) ?? 0;
      return (
        code >= 32 &&
        !(code >= 127 && code <= 159) &&
        !(code >= 0xd800 && code <= 0xdfff) &&
        !(code >= 0x202a && code <= 0x202e) &&
        !(code >= 0x2066 && code <= 0x2069)
      );
    })
    .slice(0, 255)
    .join('')
    .trim();
  return !safe || safe === '.' || safe === '..' ? 'ficheiro' : safe;
}

export function uniqueDownloadNames(names: string[]): string[] {
  const used = new Set<string>();
  return names.map((original) => {
    const safe = safeDownloadName(original);
    const extension = posix.extname(safe);
    const base = safe.slice(0, safe.length - extension.length);
    let name = safe;
    let suffix = 2;
    while (used.has(name.toLowerCase()))
      name = `${base} (${suffix++})${extension}`;
    used.add(name.toLowerCase());
    return name;
  });
}
