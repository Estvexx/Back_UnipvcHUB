import { Types } from 'mongoose';
import type {
  StoredFile,
  UploadedFile,
} from '../../src/common/files/uploaded-file';
import type { NoteAttachment } from '../../src/models/note.schema';

export const png = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64',
);

export function uploadedFile(
  overrides: Partial<UploadedFile> = {},
): UploadedFile {
  const buffer = overrides.buffer ?? png;
  return {
    originalname: 'imagem.png',
    mimetype: 'image/png',
    size: buffer.length,
    buffer,
    ...overrides,
  };
}

export function storedFile(overrides: Partial<StoredFile> = {}): StoredFile {
  const storageKey = overrides.storageKey ?? 'uploadthing_key.png';
  return {
    storageKey,
    url: `https://testapp.ufs.sh/f/${storageKey}`,
    originalName: 'imagem.png',
    mimeType: 'image/png',
    size: png.length,
    ...overrides,
  };
}

export function noteAttachment(
  overrides: Partial<NoteAttachment> = {},
): NoteAttachment {
  return { ...storedFile(overrides), id: new Types.ObjectId(), ...overrides };
}
