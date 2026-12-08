import { EventEmitter } from 'node:events';
import { Readable } from 'node:stream';
import type { Response } from 'express';
import {
  downloadSignal,
  inlineDisposition,
  streamDownload,
} from '../../../src/common/files/download-response';

describe('respostas de download', () => {
  it('cancela a leitura quando o cliente fecha a resposta', () => {
    const response = new EventEmitter() as Response;
    const signal = downloadSignal(response);
    expect(signal.aborted).toBe(false);
    response.emit('close');
    expect(signal.aborted).toBe(true);
  });

  it('não usa nomes inseguros em Content-Disposition', () => {
    expect(inlineDisposition('../a\r\n"(á).pdf')).toBe(
      'inline; filename="ficheiro"; filename*=UTF-8\'\'a%22%28%C3%A1%29.pdf',
    );
  });

  it('interrompe respostas com erro em vez de devolver um download truncado como sucesso', () => {
    const methods = {
      setHeader: jest.fn(),
      destroy: jest.fn(),
      destroyed: false,
    };
    const response = methods as unknown as Response;
    const stream = Readable.from([]);
    const download = streamDownload(response, stream, { type: 'image/png' });
    download.errorHandler(new Error('Falha simulada.'), {} as never);
    expect(methods.destroy).toHaveBeenCalled();
    expect(methods.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'private, no-store',
    );
  });
});
