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
import type { CreateNoteDto } from '../dto/notes/create-note.dto';
import type { ListAllNotesQueryDto } from '../dto/notes/list-all-notes-query.dto';
import type { UpdateNoteDto } from '../dto/notes/update-note.dto';
import { NotesRepository } from '../repositories/notes.repository';
import { NoteFilesService, UploadedNoteFile } from './note-files.service';
import { UsersService } from './users.service';

type StoredNote = NonNullable<Awaited<ReturnType<NotesRepository['findById']>>>;
type StoredAttachment = StoredNote['attachments'][number];

@Injectable()
export class NotesService {
  private readonly audience: string;

  constructor(
    private readonly notes: NotesRepository,
    private readonly users: UsersService,
    private readonly files: NoteFilesService,
    config: ConfigService,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  private isAdmin(payload: JWTPayload): boolean {
    return getClientRoles(payload, this.audience).includes('admin');
  }

  private async requireActiveSubject(id: string): Promise<void> {
    const subject = await this.notes.findSubjectById(id);
    if (!subject) throw new NotFoundException('Disciplina não encontrada.');
    if (!subject.active)
      throw new ConflictException('A disciplina está inativa.');
    const course = await this.notes.findCourseById(subject.courseId.toString());
    if (!course) throw new NotFoundException('Curso não encontrado.');
    if (!course.active) throw new ConflictException('O curso está inativo.');
  }

  private publicNote(note: StoredNote) {
    return {
      _id: note._id,
      authorId: note.authorId,
      subjectId: note.subjectId,
      title: note.title,
      description: note.description,
      status: note.status,
      attachments: note.attachments.map(
        ({ id, originalName, mimeType, size }) => ({
          id,
          originalName,
          mimeType,
          size,
        }),
      ),
      created_at: note.created_at,
      updated_at: note.updated_at,
    };
  }

  private async getNote(id: string): Promise<StoredNote> {
    const note = await this.notes.findById(id);
    if (!note) throw new NotFoundException('Apontamento não encontrado.');
    return note;
  }

  private async requireReadable(
    note: StoredNote,
    payload: JWTPayload,
  ): Promise<void> {
    if (this.isAdmin(payload)) return;
    if (note.status !== 'published')
      throw new NotFoundException('Apontamento não encontrado.');
    try {
      await this.requireActiveSubject(note.subjectId.toString());
    } catch (error) {
      if (
        error instanceof NotFoundException ||
        error instanceof ConflictException
      ) {
        throw new NotFoundException('Apontamento não encontrado.');
      }
      throw error;
    }
  }

  private async requireManageable(
    note: StoredNote,
    payload: JWTPayload,
  ): Promise<void> {
    if (this.isAdmin(payload)) return;
    await this.requireReadable(note, payload);
    const user = await this.users.getOwnProfile(payload);
    if (note.authorId.toString() !== user._id.toString()) {
      throw new ForbiddenException(
        'Não tens permissão para gerir este apontamento.',
      );
    }
  }

  async create(
    payload: JWTPayload,
    dto: CreateNoteDto,
    files: UploadedNoteFile[],
  ) {
    await this.requireActiveSubject(dto.subjectId);
    const author = await this.users.getOwnProfile(payload);
    this.files.validateFiles(files);
    const attachments = await this.files.saveFiles(files);
    const note = await this.notes.create(
      dto,
      author._id.toString(),
      attachments,
    );
    return this.publicNote(note);
  }

  async findAll(
    payload: JWTPayload,
    query: ListAllNotesQueryDto,
    mode: 'published' | 'mine' | 'all',
  ) {
    const { page, limit } = query;
    const authorId =
      mode === 'mine'
        ? (await this.users.getOwnProfile(payload))._id.toString()
        : undefined;
    const { data, total } = await this.notes.findAll(query, mode, authorId);
    return {
      data: data.map((note) => this.publicNote(note)),
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string, payload: JWTPayload) {
    const note = await this.getNote(id);
    await this.requireReadable(note, payload);
    return this.publicNote(note);
  }

  async update(id: string, payload: JWTPayload, dto: UpdateNoteDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const note = await this.getNote(id);
    await this.requireManageable(note, payload);
    return this.publicNote(await this.notes.update(note, dto));
  }

  async addAttachments(
    id: string,
    payload: JWTPayload,
    files: UploadedNoteFile[],
  ) {
    const note = await this.getNote(id);
    await this.requireManageable(note, payload);
    this.files.validateFiles(files, note.attachments);
    const attachments = await this.files.saveFiles(files);
    return this.publicNote(await this.notes.addAttachments(note, attachments));
  }

  private findAttachment(
    note: StoredNote,
    attachmentId: string,
  ): StoredAttachment {
    const attachment = note.attachments.find(
      (item) => item.id.toString() === attachmentId.toLowerCase(),
    );
    if (!attachment) throw new NotFoundException('Anexo não encontrado.');
    return attachment;
  }

  async removeAttachment(
    id: string,
    attachmentId: string,
    payload: JWTPayload,
  ) {
    const note = await this.getNote(id);
    await this.requireManageable(note, payload);
    const attachment = this.findAttachment(note, attachmentId);
    if (note.attachments.length <= 1)
      throw new BadRequestException(
        'O apontamento deve manter pelo menos um anexo.',
      );
    await this.files.deleteFile(attachment.storageKey);
    return this.publicNote(
      await this.notes.removeAttachment(note, attachment.id.toString()),
    );
  }

  async file(id: string, attachmentId: string, payload: JWTPayload) {
    const note = await this.getNote(id);
    await this.requireReadable(note, payload);
    const attachment = this.findAttachment(note, attachmentId);
    return {
      attachment,
      path: await this.files.getPath(attachment.storageKey),
    };
  }

  async filesForDownload(
    id: string,
    payload: JWTPayload,
    attachmentIds?: string[],
  ) {
    const note = await this.getNote(id);
    await this.requireReadable(note, payload);

    let attachments = note.attachments;
    if (attachmentIds !== undefined) {
      const ids = attachmentIds.map((attachmentId) =>
        attachmentId.toLowerCase(),
      );
      if (new Set(ids).size !== ids.length) {
        throw new BadRequestException('Não repitas identificadores de anexos.');
      }
      attachments = ids.map((attachmentId) =>
        this.findAttachment(note, attachmentId),
      );
    }
    if (attachments.length === 0) {
      throw new NotFoundException('Não existem anexos para descarregar.');
    }

    return Promise.all(
      attachments.map(async (attachment) => ({
        originalName: attachment.originalName,
        path: await this.files.getPath(attachment.storageKey),
      })),
    );
  }

  async restore(id: string) {
    const note = await this.getNote(id);
    if (note.status !== 'unavailable')
      throw new ConflictException('O apontamento já está publicado.');
    await this.requireActiveSubject(note.subjectId.toString());
    return this.publicNote(await this.notes.restore(note));
  }

  async remove(id: string, payload: JWTPayload): Promise<void> {
    const note = await this.getNote(id);
    await this.requireManageable(note, payload);
    for (const attachment of note.attachments) {
      await this.files.deleteFile(attachment.storageKey);
    }
    await this.notes.remove(note);
  }
}
