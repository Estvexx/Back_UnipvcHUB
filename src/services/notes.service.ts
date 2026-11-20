import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { JWTPayload } from 'jose';
import { Model, Types } from 'mongoose';
import { getClientRoles } from '../auth/client-roles';
import { CreateNoteDto } from '../dto/notes/create-note.dto';
import { ListAllNotesQueryDto } from '../dto/notes/list-all-notes-query.dto';
import { UpdateNoteDto } from '../dto/notes/update-note.dto';
import { Course } from '../models/course.schema';
import { Note, NoteAttachment, NoteDocument } from '../models/note.schema';
import { Subject } from '../models/subject.schema';
import { NoteFilesService, UploadedNoteFile } from './note-files.service';
import { UsersService } from './users.service';

@Injectable()
export class NotesService {
  private readonly audience: string;

  constructor(
    @InjectModel(Note.name) private readonly noteModel: Model<Note>,
    @InjectModel(Subject.name) private readonly subjectModel: Model<Subject>,
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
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
    const subject = await this.subjectModel.findById(id).exec();
    if (!subject) throw new NotFoundException('Disciplina não encontrada.');
    if (!subject.active)
      throw new ConflictException('A disciplina está inativa.');
    const course = await this.courseModel.findById(subject.courseId).exec();
    if (!course) throw new NotFoundException('Curso não encontrado.');
    if (!course.active) throw new ConflictException('O curso está inativo.');
  }

  private publicNote(note: NoteDocument) {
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

  private async getNote(id: string): Promise<NoteDocument> {
    const note = await this.noteModel.findById(id).exec();
    if (!note) throw new NotFoundException('Apontamento não encontrado.');
    return note;
  }

  private async requireReadable(
    note: NoteDocument,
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
    note: NoteDocument,
    payload: JWTPayload,
  ): Promise<void> {
    if (this.isAdmin(payload)) return;
    await this.requireReadable(note, payload);
    const user = await this.users.getOwnProfile(payload);
    if (!note.authorId.equals(user._id)) {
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
    const note = await this.noteModel.create({
      ...dto,
      authorId: author._id,
      attachments,
    });
    return this.publicNote(note);
  }

  async findAll(
    payload: JWTPayload,
    query: ListAllNotesQueryDto,
    mode: 'published' | 'mine' | 'all',
  ) {
    const { page, limit, sortBy, order, courseId, subjectId, status } = query;
    const includeUnavailable = mode === 'all';
    let subjectIds: Types.ObjectId[] | undefined;
    if (!includeUnavailable || courseId) {
      const courses = await this.courseModel
        .find({
          ...(includeUnavailable ? {} : { active: true }),
          ...(courseId ? { _id: courseId } : {}),
        })
        .select('_id')
        .lean()
        .exec();
      const subjects = await this.subjectModel
        .find({
          ...(includeUnavailable ? {} : { active: true }),
          courseId: { $in: courses.map((course) => course._id) },
          ...(subjectId ? { _id: subjectId } : {}),
        })
        .select('_id')
        .lean()
        .exec();
      subjectIds = subjects.map((subject) => subject._id);
    }
    const filter = {
      ...(subjectIds
        ? { subjectId: { $in: subjectIds } }
        : subjectId
          ? { subjectId }
          : {}),
      ...(includeUnavailable
        ? status
          ? { status }
          : {}
        : { status: 'published' }),
      ...(mode === 'mine'
        ? { authorId: (await this.users.getOwnProfile(payload))._id }
        : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.noteModel
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.noteModel.countDocuments(filter).exec(),
    ]);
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
    note.set(dto);
    await note.save();
    return this.publicNote(note);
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
    note.attachments.push(...attachments);
    await note.save();
    return this.publicNote(note);
  }

  private findAttachment(
    note: NoteDocument,
    attachmentId: string,
  ): NoteAttachment {
    const attachment = note.attachments.find((item) =>
      item.id.equals(new Types.ObjectId(attachmentId)),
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
    note.attachments = note.attachments.filter(
      (item) => !item.id.equals(attachment.id),
    );
    await note.save();
    return this.publicNote(note);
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
    note.status = 'published';
    await note.save();
    return this.publicNote(note);
  }

  async remove(id: string, payload: JWTPayload): Promise<void> {
    const note = await this.getNote(id);
    await this.requireManageable(note, payload);
    for (const attachment of note.attachments) {
      await this.files.deleteFile(attachment.storageKey);
    }
    await note.deleteOne();
  }
}
