import { Readable } from 'node:stream';
import {
  BadGatewayException,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { UTApi, UTFile } from 'uploadthing/server';
import { safeDownloadName } from '../common/files/file-validation';
import type { StoredFile, UploadedFile } from '../common/files/uploaded-file';

@Injectable()
export class UploadThingService {
  private readonly logger = new Logger(UploadThingService.name);
  private readonly api: UTApi;

  constructor(config: ConfigService) {
    const token = config.getOrThrow<string>('UPLOADTHING_TOKEN');
    if (!token.trim())
      throw new Error('Define UPLOADTHING_TOKEN no ambiente do backend.');
    this.api = new UTApi({
      token,
      // Os erros são traduzidos abaixo, sem registar respostas ou segredos do SDK.
      logLevel: 'None',
      fetch: (input, init) => {
        const signal = init && 'signal' in init ? init.signal : undefined;
        return fetch(input, {
          ...init,
          signal: AbortSignal.any([
            AbortSignal.timeout(30_000),
            ...(signal ? [signal] : []),
            ...(input instanceof Request ? [input.signal] : []),
          ]),
        });
      },
    });
  }

  async uploadStoredFiles(
    files: UploadedFile[],
    operation: string,
  ): Promise<StoredFile[]> {
    const uploaded: StoredFile[] = [];
    try {
      // Uma resposta por ficheiro torna explícita a compensação de envios parciais.
      for (const file of files) {
        const originalName = safeDownloadName(file.originalname);
        const result = await this.api.uploadFiles(
          new UTFile([new Uint8Array(file.buffer)], originalName, {
            type: file.mimetype,
          }),
          { contentDisposition: 'inline' },
        );
        if (result.error || !result.data) throw new Error('Upload recusado.');
        const stored = {
          storageKey: result.data.key,
          url: result.data.ufsUrl,
          originalName,
          mimeType: file.mimetype,
          size: file.size,
        };
        uploaded.push(stored);
        this.getStoredFileUrl(stored);
      }
      return uploaded;
    } catch {
      await this.discardStoredFiles(
        uploaded.map((file) => file.storageKey),
        operation,
      );
      this.logger.warn(
        JSON.stringify({ operation, message: 'Falha no envio de ficheiros.' }),
      );
      throw new BadGatewayException('Não foi possível enviar os ficheiros.');
    }
  }

  private getStoredFileUrl(file: StoredFile): URL {
    try {
      const url = new URL(file.url);
      if (
        !file.storageKey ||
        /[\\/?#\s]/.test(file.storageKey) ||
        url.protocol !== 'https:' ||
        !/^[a-z0-9-]+\.ufs\.sh$/.test(url.hostname) ||
        url.username ||
        url.password ||
        url.port ||
        url.search ||
        url.hash ||
        url.pathname !== `/f/${encodeURIComponent(file.storageKey)}`
      )
        throw new Error();
      return url;
    } catch {
      throw new BadGatewayException(
        'A referência do ficheiro remoto é inválida.',
      );
    }
  }

  private async requestStoredFile(
    file: StoredFile,
    method: 'HEAD' | 'GET',
    controller: AbortController,
    signal?: AbortSignal,
  ): Promise<Response> {
    const url = this.getStoredFileUrl(file);
    try {
      const response = await fetch(url, {
        method,
        headers: { 'Accept-Encoding': 'identity' },
        redirect: 'error',
        signal: AbortSignal.any([
          controller.signal,
          AbortSignal.timeout(60_000),
          ...(signal ? [signal] : []),
        ]),
      });
      if (response.status === 404)
        throw new NotFoundException('Ficheiro não encontrado.');
      if (!response.ok) throw new Error();
      const length = response.headers.get('content-length');
      const encoding = response.headers.get('content-encoding');
      const mime = response.headers.get('content-type')?.split(';')[0].trim();
      if (
        mime !== file.mimeType ||
        (length !== null &&
          (!encoding || encoding === 'identity') &&
          Number(length) !== file.size)
      )
        throw new Error();
      return response;
    } catch (error) {
      controller.abort();
      if (error instanceof NotFoundException) throw error;
      throw new BadGatewayException(
        'Não foi possível obter o ficheiro remoto.',
      );
    }
  }

  async checkStoredFile(file: StoredFile, signal?: AbortSignal): Promise<void> {
    const controller = new AbortController();
    try {
      await this.requestStoredFile(file, 'HEAD', controller, signal);
    } finally {
      controller.abort();
    }
  }

  async openStoredFile(
    file: StoredFile,
    signal?: AbortSignal,
  ): Promise<Readable> {
    const controller = new AbortController();
    const response = await this.requestStoredFile(
      file,
      'GET',
      controller,
      signal,
    );
    if (!response.body) {
      controller.abort();
      throw new BadGatewayException('O ficheiro remoto não tem conteúdo.');
    }
    const stream = Readable.from(
      this.readStoredFileBody(response.body, file, controller),
      {
        objectMode: false,
      },
    );
    stream.once('close', () => controller.abort());
    return stream;
  }

  private async *readStoredFileBody(
    body: ReadableStream<Uint8Array>,
    file: StoredFile,
    controller: AbortController,
  ): AsyncGenerator<Uint8Array> {
    const reader = body.getReader();
    let received = 0;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        received += value.byteLength;
        if (received > file.size) throw new Error();
        yield value;
      }
      if (received !== file.size) throw new Error();
    } catch {
      this.logger.warn('Leitura remota interrompida ou com tamanho inválido.');
      throw new Error('Não foi possível ler o ficheiro remoto.');
    } finally {
      reader.releaseLock();
      controller.abort();
    }
  }

  private async removeStoredFiles(
    keys: string[],
    operation: string,
  ): Promise<boolean> {
    const pending: string[] = [];
    for (const key of new Set(keys)) {
      try {
        const result = await this.api.deleteFiles(key);
        // Zero também é sucesso: repetir a eliminação de um ficheiro ausente é seguro.
        if (!result.success || ![0, 1].includes(result.deletedCount))
          pending.push(key);
      } catch {
        pending.push(key);
      }
    }
    if (pending.length)
      this.logger.error(
        JSON.stringify({
          operation,
          message: 'Eliminação remota pendente; requer recuperação manual.',
          pendingStorageKeys: pending,
        }),
      );
    return pending.length === 0;
  }

  async deleteStoredFiles(keys: string[], operation: string): Promise<void> {
    if (!(await this.removeStoredFiles(keys, operation))) {
      throw new BadGatewayException(
        'A alteração foi guardada, mas a eliminação dos ficheiros remotos ficou pendente.',
      );
    }
  }

  // Compensação: preserva o erro original; falhas de limpeza ficam explícitas nos logs.
  async discardStoredFiles(keys: string[], operation: string): Promise<void> {
    await this.removeStoredFiles(keys, operation);
  }
}
