import {
  CallHandler,
  ExecutionContext,
  Injectable,
  NestInterceptor,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import type { Observable } from 'rxjs';
import { NoteFilesService } from '../../services/note-files.service';

@Injectable()
export class NoteFilesInterceptor implements NestInterceptor {
  private readonly interceptor: NestInterceptor;

  constructor(files: NoteFilesService) {
    const Interceptor = FilesInterceptor(
      'files',
      files.maxImages + files.maxPdfs,
      {
        limits: {
          fileSize: files.maxFileBytes,
          files: files.maxImages + files.maxPdfs,
          fields: 10,
          fieldSize: 8192,
        },
      },
    );
    this.interceptor = new Interceptor();
  }

  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<unknown> | Promise<Observable<unknown>> {
    return this.interceptor.intercept(context, next);
  }
}
