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
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import { CoursesRepository } from '../repositories/courses.repository';
import { NotesRepository } from '../repositories/notes.repository';
import { NoteRequestsRepository } from '../repositories/note-requests.repository';
import { SubjectsRepository } from '../repositories/subjects.repository';
import { NoteFilesService, UploadedNoteFile } from './note-files.service';
import { UsersService } from './users.service';

type StoredNote = NonNullable<
  Awaited<ReturnType<NotesRepository['findNoteById']>>
>;
type StoredAttachment = StoredNote['attachments'][number];

@Injectable()
export class NotesService {
  private readonly audience: string;

  constructor(
    private readonly notesRepository: NotesRepository,
    private readonly usersService: UsersService,
    private readonly noteFilesService: NoteFilesService,
    config: ConfigService,
    private readonly subjectsRepository: SubjectsRepository,
    private readonly coursesRepository: CoursesRepository,
    private readonly noteRequestsRepository: NoteRequestsRepository,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  private isAdmin(payload: JWTPayload): boolean {
    return getClientRoles(payload, this.audience).includes('admin');
  }

  private async validateSubjectAndCourseAreActive(id: string): Promise<void> {
    const subject = await this.subjectsRepository.findSubjectById(id);
    if (!subject?.active)
      throw new NotFoundException('Disciplina não encontrada.');
    if (
      !(await this.coursesRepository.isCourseActive(
        subject.courseId.toString(),
      ))
    )
      throw new NotFoundException('Curso não encontrado.');
  }

  toPublicNote(note: StoredNote) {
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
    const note = await this.notesRepository.findNoteById(id);
    if (!note) throw new NotFoundException('Apontamento não encontrado.');
    return note;
  }

  private async validateNoteIsReadable(
    note: StoredNote,
    payload: JWTPayload,
  ): Promise<void> {
    if (this.isAdmin(payload)) return;
    if (note.status !== 'published')
      throw new NotFoundException('Apontamento não encontrado.');
    try {
      await this.validateSubjectAndCourseAreActive(note.subjectId.toString());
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

  private async validateNoteIsManageable(
    note: StoredNote,
    payload: JWTPayload,
  ): Promise<void> {
    if (this.isAdmin(payload)) return;
    await this.validateNoteIsReadable(note, payload);
    const user = await this.usersService.getOwnProfile(payload);
    if (note.authorId.toString() !== user._id.toString()) {
      throw new ForbiddenException(
        'Não tens permissão para gerir este apontamento.',
      );
    }
  }

  async createNote(
    payload: JWTPayload,
    dto: CreateNoteDto,
    files: UploadedNoteFile[],
  ) {
    await this.validateSubjectAndCourseAreActive(dto.subjectId);
    const author = await this.usersService.getOwnProfile(payload);
    this.noteFilesService.validateNoteFiles(files);
    const attachments = await this.noteFilesService.saveNoteFiles(files);
    try {
      const note = dto.requestId
        ? await this.noteRequestsRepository.withTransaction(async (session) => {
            const request =
              await this.noteRequestsRepository.lockActiveNoteRequest(
                dto.requestId!,
                dto.subjectId,
                session,
              );
            if (!request)
              throw new NotFoundException(
                'Pedido não encontrado ou disciplina incompatível.',
              );
            const created = await this.notesRepository.createNote(
              dto,
              author._id.toString(),
              attachments,
              session,
            );
            await this.noteRequestsRepository.createRequestNote(
              dto.requestId!,
              created._id.toString(),
              session,
            );
            return created;
          })
        : await this.notesRepository.createNote(
            dto,
            author._id.toString(),
            attachments,
          );
      return this.toPublicNote(note);
    } catch (error) {
      await Promise.allSettled(
        attachments.map((attachment) =>
          this.noteFilesService.deleteNoteFile(attachment.storageKey),
        ),
      );
      throw error;
    }
  }

  async listNotes(
    payload: JWTPayload,
    query: ListAllNotesQueryDto,
    mode: 'published' | 'mine' | 'all',
  ) {
    const authorId =
      mode === 'mine'
        ? (await this.usersService.getOwnProfile(payload))._id.toString()
        : undefined;
    const { data, total } = await this.notesRepository.listNotes(
      query,
      mode,
      authorId,
    );
    return createPaginatedResponse(
      data.map((note) => this.toPublicNote(note)),
      total,
      query,
    );
  }

  async findNoteById(id: string, payload: JWTPayload) {
    const note = await this.getNote(id);
    await this.validateNoteIsReadable(note, payload);
    return this.toPublicNote(note);
  }

  async updateNote(id: string, payload: JWTPayload, dto: UpdateNoteDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const note = await this.getNote(id);
    await this.validateNoteIsManageable(note, payload);
    return this.toPublicNote(await this.notesRepository.updateNote(note, dto));
  }

  async addNoteAttachments(
    id: string,
    payload: JWTPayload,
    files: UploadedNoteFile[],
  ) {
    const note = await this.getNote(id);
    await this.validateNoteIsManageable(note, payload);
    this.noteFilesService.validateNoteFiles(files, note.attachments);
    const attachments = await this.noteFilesService.saveNoteFiles(files);
    return this.toPublicNote(
      await this.notesRepository.addNoteAttachments(note, attachments),
    );
  }

  private findNoteAttachment(
    note: StoredNote,
    attachmentId: string,
  ): StoredAttachment {
    const attachment = note.attachments.find(
      (item) => item.id.toString() === attachmentId.toLowerCase(),
    );
    if (!attachment) throw new NotFoundException('Anexo não encontrado.');
    return attachment;
  }

  async removeNoteAttachment(
    id: string,
    attachmentId: string,
    payload: JWTPayload,
  ) {
    const note = await this.getNote(id);
    await this.validateNoteIsManageable(note, payload);
    const attachment = this.findNoteAttachment(note, attachmentId);
    if (note.attachments.length <= 1)
      throw new BadRequestException(
        'O apontamento deve manter pelo menos um anexo.',
      );
    await this.noteFilesService.deleteNoteFile(attachment.storageKey);
    return this.toPublicNote(
      await this.notesRepository.removeNoteAttachment(
        note,
        attachment.id.toString(),
      ),
    );
  }

  async getNoteAttachmentFile(
    id: string,
    attachmentId: string,
    payload: JWTPayload,
  ) {
    const note = await this.getNote(id);
    await this.validateNoteIsReadable(note, payload);
    const attachment = this.findNoteAttachment(note, attachmentId);
    return {
      attachment,
      path: await this.noteFilesService.getNoteFilePath(attachment.storageKey),
    };
  }

  async getNoteFilesForDownload(
    id: string,
    payload: JWTPayload,
    attachmentIds?: string[],
  ) {
    const note = await this.getNote(id);
    await this.validateNoteIsReadable(note, payload);

    let attachments = note.attachments;
    if (attachmentIds !== undefined) {
      const ids = attachmentIds.map((attachmentId) =>
        attachmentId.toLowerCase(),
      );
      if (new Set(ids).size !== ids.length) {
        throw new BadRequestException('Não repitas identificadores de anexos.');
      }
      attachments = ids.map((attachmentId) =>
        this.findNoteAttachment(note, attachmentId),
      );
    }
    if (attachments.length === 0) {
      throw new NotFoundException('Não existem anexos para descarregar.');
    }

    return Promise.all(
      attachments.map(async (attachment) => ({
        originalName: attachment.originalName,
        path: await this.noteFilesService.getNoteFilePath(
          attachment.storageKey,
        ),
      })),
    );
  }

  async restoreNote(id: string) {
    const note = await this.getNote(id);
    if (note.status !== 'unavailable')
      throw new ConflictException('O apontamento já está publicado.');
    await this.validateSubjectAndCourseAreActive(note.subjectId.toString());
    return this.toPublicNote(await this.notesRepository.restoreNote(note));
  }

  async deleteNote(id: string, payload: JWTPayload): Promise<void> {
    const note = await this.getNote(id);
    await this.validateNoteIsManageable(note, payload);
    await this.notesRepository.deleteNote(note);
    for (const attachment of note.attachments) {
      await this.noteFilesService.deleteNoteFile(attachment.storageKey);
    }
  }
}
