import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UploadedFiles,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiProduces,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import type { JWTPayload } from 'jose';
import { Roles } from '../auth/decorators/roles.decorator';
import type { AuthenticatedRequest } from '../auth/guards/authentication.guard';
import {
  downloadSignal,
  inlineDisposition,
  streamDownload,
} from '../common/files/download-response';
import type { UploadedFile } from '../common/files/uploaded-file';
import { NoteFilesInterceptor } from '../common/interceptors/note-files.interceptor';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateNoteDto } from '../dto/notes/create-note.dto';
import { DownloadNoteAttachmentsDto } from '../dto/notes/download-note-attachments.dto';
import { ListAllNotesQueryDto } from '../dto/notes/list-all-notes-query.dto';
import { ListNotesQueryDto } from '../dto/notes/list-notes-query.dto';
import { UpdateNoteDto } from '../dto/notes/update-note.dto';
import { NotesService } from '../services/notes.service';

@ApiTags('Notes')
@Controller('notes')
export class NotesController {
  constructor(private readonly notes: NotesService) {}

  private payload(request: AuthenticatedRequest): JWTPayload {
    if (!request.user)
      throw new UnauthorizedException('É necessário iniciar sessão.');
    return request.user;
  }

  @Post()
  @UseInterceptors(NoteFilesInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['title', 'description', 'subjectId', 'files'],
      properties: {
        title: { type: 'string', example: 'Introdução à programação' },
        description: { type: 'string', example: 'Resumo da matéria.' },
        subjectId: { type: 'string', description: 'ID da disciplina ativa' },
        requestId: {
          type: 'string',
          description: 'ID opcional do pedido de apontamentos',
        },
        files: { type: 'array', items: { type: 'string', format: 'binary' } },
      },
    },
  })
  @ApiOperation({ summary: 'Publicar apontamento com anexos' })
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateNoteDto,
    @UploadedFiles() files: UploadedFile[] = [],
  ) {
    return this.notes.createNote(this.payload(request), dto, files);
  }

  @Get()
  @ApiOperation({ summary: 'Listar apontamentos publicados' })
  findAll(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListNotesQueryDto,
  ) {
    return this.notes.listNotes(this.payload(request), query, 'published');
  }

  @Get('me')
  @ApiOperation({ summary: 'Listar os próprios apontamentos publicados' })
  findMine(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListNotesQueryDto,
  ) {
    return this.notes.listNotes(this.payload(request), query, 'mine');
  }

  @Get('all')
  @Roles('admin')
  @ApiOperation({ summary: 'Listar todos os apontamentos' })
  findAllForAdmin(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListAllNotesQueryDto,
  ) {
    return this.notes.listNotes(this.payload(request), query, 'all');
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar apontamento' })
  findOne(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notes.findNoteById(id, this.payload(request));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar apontamento' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateNoteDto,
  ) {
    return this.notes.updateNote(id, this.payload(request), dto);
  }

  @Patch(':id/restore')
  @Roles('admin')
  @ApiOperation({ summary: 'Reativar apontamento' })
  restore(@Param('id', ParseObjectIdPipe) id: string) {
    return this.notes.restoreNote(id);
  }

  @Post(':id/attachments')
  @UseInterceptors(NoteFilesInterceptor)
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['files'],
      properties: {
        files: { type: 'array', items: { type: 'string', format: 'binary' } },
      },
    },
  })
  @ApiOperation({ summary: 'Adicionar anexos' })
  addAttachments(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @UploadedFiles() files: UploadedFile[] = [],
  ) {
    return this.notes.addNoteAttachments(id, this.payload(request), files);
  }

  @Delete(':id/attachments/:attachmentId')
  @ApiOperation({ summary: 'Eliminar anexo' })
  removeAttachment(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('attachmentId', ParseObjectIdPipe) attachmentId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notes.removeNoteAttachment(
      id,
      attachmentId,
      this.payload(request),
    );
  }

  @Get(':id/attachments/:attachmentId/preview')
  @ApiOperation({ summary: 'Pré-visualizar anexo' })
  async preview(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('attachmentId', ParseObjectIdPipe) attachmentId: string,
    @Req() request: AuthenticatedRequest,
    @Res({ passthrough: true }) response: Response,
  ) {
    return this.sendPreview(id, attachmentId, request, response);
  }

  @Post(':id/download')
  @HttpCode(200)
  @ApiOperation({ summary: 'Descarregar anexos selecionados ou todos em ZIP' })
  @ApiProduces('application/zip')
  async downloadAttachments(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: DownloadNoteAttachmentsDto,
    @Res({ passthrough: true }) response: Response,
  ) {
    const stream = await this.notes.createNoteDownload(
      id,
      this.payload(request),
      dto?.attachmentIds,
      downloadSignal(response),
    );
    return streamDownload(response, stream, {
      type: 'application/zip',
      disposition: `attachment; filename="apontamento-${id}.zip"`,
    });
  }

  private async sendPreview(
    id: string,
    attachmentId: string,
    request: AuthenticatedRequest,
    response: Response,
  ) {
    const { attachment, stream } = await this.notes.getNoteAttachmentFile(
      id,
      attachmentId,
      this.payload(request),
      downloadSignal(response),
    );
    response.setHeader('Content-Security-Policy', 'sandbox');
    return streamDownload(response, stream, {
      type: attachment.mimeType,
      disposition: inlineDisposition(attachment.originalName),
      length: attachment.size,
    });
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Eliminar apontamento e anexos definitivamente' })
  remove(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.notes.deleteNote(id, this.payload(request));
  }
}
