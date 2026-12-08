import { BadRequestException } from '@nestjs/common';
import {
  safeDownloadName,
  uniqueDownloadNames,
  validateUploadedFile,
} from '../../../src/common/files/file-validation';
import { uploadedFile } from '../fixtures';

describe('validação comum de ficheiros', () => {
  it.each([
    ['image/png', 'teste.PNG', undefined],
    ['image/jpeg', 'teste.jpeg', Buffer.from([255, 216, 255, 224])],
    ['image/webp', 'teste.webp', Buffer.from('RIFF0000WEBP')],
    ['application/pdf', 'teste.pdf', Buffer.from('%PDF-1.4\n%%EOF')],
  ])(
    'aceita a assinatura, MIME e extensão coerentes de %s',
    (mimetype, originalname, buffer) => {
      expect(() =>
        validateUploadedFile(
          uploadedFile({
            mimetype,
            originalname,
            ...(buffer ? { buffer, size: buffer.length } : {}),
          }),
          1024,
          true,
        ),
      ).not.toThrow();
    },
  );

  it.each([
    { mimetype: 'text/html' },
    { originalname: 'imagem.html' },
    { buffer: Buffer.from('<script>'), size: 8 },
    { size: 0 },
    { size: 1.5 },
    { size: 999 },
    { buffer: Buffer.alloc(0), size: 0 },
  ])(
    'rejeita conteúdo, MIME, extensão ou tamanho inválido: %o',
    (overrides) => {
      expect(() =>
        validateUploadedFile(uploadedFile(overrides), 1024, true),
      ).toThrow(BadRequestException);
    },
  );

  it('rejeita ficheiros acima do limite e PDFs no marketplace', () => {
    expect(() => validateUploadedFile(uploadedFile(), 1, true)).toThrow();
    expect(() =>
      validateUploadedFile(
        uploadedFile({
          mimetype: 'application/pdf',
          originalname: 'a.pdf',
          buffer: Buffer.from('%PDF-1.4'),
          size: 8,
        }),
        1024,
        false,
      ),
    ).toThrow('fotografias');
  });

  it.each([
    ['../../segredo.pdf', 'segredo.pdf'],
    ['C:\\pasta\\a\r\n.pdf', 'a.pdf'],
    ['C:imagem.png', 'imagem.png'],
    ['..', 'ficheiro'],
    ['.', 'ficheiro'],
    ['', 'ficheiro'],
    ['a\u202eb.pdf', 'ab.pdf'],
    ['a\ud800.pdf', 'a.pdf'],
  ])('normaliza %p para um nome seguro', (name, expected) => {
    expect(safeDownloadName(name)).toBe(expected);
  });

  it('limita o comprimento e diferencia colisões sem distinguir maiúsculas', () => {
    expect(Array.from(safeDownloadName('a'.repeat(300)))).toHaveLength(255);
    expect(
      uniqueDownloadNames(['../a.pdf', 'A.pdf', 'a (2).pdf', 'a.pdf']),
    ).toEqual(['a.pdf', 'A (2).pdf', 'a (2) (2).pdf', 'a (3).pdf']);
  });
});
