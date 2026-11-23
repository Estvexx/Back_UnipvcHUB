import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import type { CreateNoteDto } from '../dto/notes/create-note.dto';
import type { ListAllNotesQueryDto } from '../dto/notes/list-all-notes-query.dto';
import type { UpdateNoteDto } from '../dto/notes/update-note.dto';
import { Note, NoteAttachment, NoteDocument } from '../models/note.schema';
import { CoursesRepository } from './courses.repository';
import { SubjectsRepository } from './subjects.repository';

@Injectable()
export class NotesRepository {
  constructor(
    @InjectModel(Note.name) private readonly notes: Model<Note>,
    private readonly subjectsRepository: SubjectsRepository,
    private readonly coursesRepository: CoursesRepository,
  ) {}

  findNoteById(id: string) {
    return this.notes.findById(id).exec();
  }

  createNote(
    dto: CreateNoteDto,
    authorId: string,
    attachments: NoteAttachment[],
  ) {
    return this.notes.create({ ...dto, authorId, attachments });
  }

  async listNotes(
    query: ListAllNotesQueryDto,
    mode: 'published' | 'mine' | 'all',
    authorId?: string,
  ) {
    const { page, limit, sortBy, order, courseId, subjectId, status } = query;
    const includeUnavailable = mode === 'all';
    let subjectIds: Types.ObjectId[] | undefined;
    if (!includeUnavailable || courseId) {
      const courses = await this.coursesRepository.listCourseIds(
        includeUnavailable,
        courseId,
      );
      const subjects = await this.subjectsRepository.listSubjectIds(
        courses.map((course) => course._id),
        includeUnavailable,
        subjectId,
      );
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
      ...(mode === 'mine' ? { authorId } : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.notes
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.notes.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  async updateNote(note: NoteDocument, dto: UpdateNoteDto) {
    note.set(dto);
    return note.save();
  }

  async addNoteAttachments(note: NoteDocument, attachments: NoteAttachment[]) {
    note.attachments.push(...attachments);
    return note.save();
  }

  async removeNoteAttachment(note: NoteDocument, attachmentId: string) {
    note.attachments = note.attachments.filter(
      (item) => item.id.toString() !== attachmentId,
    );
    return note.save();
  }

  async restoreNote(note: NoteDocument) {
    note.status = 'published';
    return note.save();
  }

  async deleteNote(note: NoteDocument): Promise<void> {
    await note.deleteOne();
  }
}
