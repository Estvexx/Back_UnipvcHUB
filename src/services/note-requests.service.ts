import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JWTPayload } from 'jose';
import { getClientRoles } from '../auth/client-roles';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import type { CreateNoteRequestDto } from '../dto/note-requests/create-note-request.dto';
import type { ListNoteRequestsQueryDto } from '../dto/note-requests/list-note-requests-query.dto';
import type { UpdateNoteRequestDto } from '../dto/note-requests/update-note-request.dto';
import type { NoteRequestDocument } from '../models/note-request.schema';
import { CoursesRepository } from '../repositories/courses.repository';
import { NoteRequestsRepository } from '../repositories/note-requests.repository';
import { NotesRepository } from '../repositories/notes.repository';
import { SubjectsRepository } from '../repositories/subjects.repository';
import { NotesService } from './notes.service';
import { UsersService } from './users.service';

@Injectable()
export class NoteRequestsService {
  private readonly audience: string;

  constructor(
    private readonly requests: NoteRequestsRepository,
    private readonly notes: NotesRepository,
    private readonly subjects: SubjectsRepository,
    private readonly courses: CoursesRepository,
    private readonly users: UsersService,
    private readonly notesService: NotesService,
    config: ConfigService,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  private isAdmin(payload: JWTPayload) {
    return getClientRoles(payload, this.audience).includes('admin');
  }

  private publicRequest(request: NoteRequestDocument) {
    return {
      _id: request._id,
      subjectId: request.subjectId,
      title: request.title,
      description: request.description,
      created_at: request.created_at,
      updated_at: request.updated_at,
    };
  }

  private async ensureSubjectActive(id: string) {
    const subject = await this.subjects.findSubjectById(id);
    if (
      !subject?.active ||
      !(await this.courses.isCourseActive(subject.courseId.toString()))
    ) {
      throw new NotFoundException('Disciplina não encontrada.');
    }
  }

  private async getActiveRequest(id: string) {
    const request = await this.requests.findActiveNoteRequestById(id);
    if (!request) throw new NotFoundException('Pedido não encontrado.');
    try {
      await this.ensureSubjectActive(request.subjectId.toString());
    } catch (error) {
      if (error instanceof NotFoundException)
        throw new NotFoundException('Pedido não encontrado.');
      throw error;
    }
    return request;
  }

  private async ensureOwner(authorId: string, payload: JWTPayload) {
    if (this.isAdmin(payload)) return;
    const user = await this.users.getOwnProfile(payload);
    if (user._id.toString() !== authorId)
      throw new ForbiddenException(
        'Não tens permissão para realizar esta operação.',
      );
  }

  async createNoteRequest(payload: JWTPayload, dto: CreateNoteRequestDto) {
    await this.ensureSubjectActive(dto.subjectId);
    const user = await this.users.getOwnProfile(payload);
    const request = await this.requests.createNoteRequest(
      dto,
      user._id.toString(),
    );
    if (!request) throw new NotFoundException('Disciplina não encontrada.');
    return this.publicRequest(request);
  }

  async listNoteRequests(
    payload: JWTPayload,
    query: ListNoteRequestsQueryDto,
    mine: boolean,
  ) {
    const authorId = mine
      ? (await this.users.getOwnProfile(payload))._id.toString()
      : undefined;
    const { data, total } = await this.requests.listNoteRequests(
      query,
      authorId,
    );
    return createPaginatedResponse(
      data.map((item) => this.publicRequest(item)),
      total,
      query,
    );
  }

  async findNoteRequest(id: string) {
    return this.publicRequest(await this.getActiveRequest(id));
  }

  async updateNoteRequest(
    id: string,
    payload: JWTPayload,
    dto: UpdateNoteRequestDto,
  ) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const request = await this.getActiveRequest(id);
    await this.ensureOwner(request.authorId.toString(), payload);
    const updated = await this.requests.updateActiveNoteRequest(id, dto);
    if (!updated) throw new NotFoundException('Pedido não encontrado.');
    return this.publicRequest(updated);
  }

  async deactivateNoteRequest(id: string, payload: JWTPayload) {
    const request = await this.getActiveRequest(id);
    await this.ensureOwner(request.authorId.toString(), payload);
    if (!(await this.requests.deactivateNoteRequest(id)))
      throw new NotFoundException('Pedido não encontrado.');
  }

  async listRequestNotes(id: string, query: ListNoteRequestsQueryDto) {
    await this.getActiveRequest(id);
    const links = await this.requests.listRequestNoteIds(id);
    const { data, total } = await this.notes.listNotes(
      query,
      'published',
      undefined,
      links.map((link) => link.noteId),
    );
    return createPaginatedResponse(
      data.map((note) => this.notesService.toPublicNote(note)),
      total,
      query,
    );
  }

  async associateRequestNote(id: string, noteId: string, payload: JWTPayload) {
    const request = await this.getActiveRequest(id);
    const note = await this.notes.findNoteById(noteId);
    if (!note || note.status !== 'published')
      throw new NotFoundException('Apontamento não encontrado.');
    await this.ensureOwner(note.authorId.toString(), payload);
    if (note.subjectId.toString() !== request.subjectId.toString())
      throw new BadRequestException(
        'O apontamento deve pertencer à disciplina do pedido.',
      );
    try {
      await this.requests.withTransaction(async (session) => {
        if (
          !(await this.requests.lockActiveNoteRequest(
            id,
            note.subjectId.toString(),
            session,
          ))
        )
          throw new NotFoundException('Pedido não encontrado.');
        if (
          !(await this.notes.lockPublishedNote(
            noteId,
            request.subjectId.toString(),
            session,
          ))
        )
          throw new NotFoundException('Apontamento não encontrado.');
        await this.requests.createRequestNote(id, noteId, session);
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000)
        throw new ConflictException(
          'O apontamento já está associado ao pedido.',
        );
      throw error;
    }
  }

  async removeRequestNote(id: string, noteId: string, payload: JWTPayload) {
    await this.getActiveRequest(id);
    const note = await this.notes.findNoteById(noteId);
    if (!note) throw new NotFoundException('Apontamento não encontrado.');
    await this.ensureOwner(note.authorId.toString(), payload);
    const result = await this.requests.removeRequestNote(id, noteId);
    if (!result.deletedCount)
      throw new NotFoundException('Associação não encontrada.');
  }
}
