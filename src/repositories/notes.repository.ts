import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model, Types } from 'mongoose';
import type { CreateNoteDto } from '../dto/notes/create-note.dto';
import type { ListAllNotesQueryDto } from '../dto/notes/list-all-notes-query.dto';
import type { UpdateNoteDto } from '../dto/notes/update-note.dto';
import { Note, NoteAttachment, NoteDocument } from '../models/note.schema';
import { RequestNote } from '../models/request-note.schema';
import { CoursesRepository } from './courses.repository';
import { SubjectsRepository } from './subjects.repository';

@Injectable()
export class NotesRepository {
  constructor(
    @InjectModel(Note.name) private readonly notes: Model<Note>,
    private readonly subjectsRepository: SubjectsRepository,
    private readonly coursesRepository: CoursesRepository,
    @InjectModel(RequestNote.name) private readonly links: Model<RequestNote>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  findNoteById(id: string) {
    return this.notes.findById(id).exec();
  }

  markPublishedNotesUnavailableBySubjects(
    subjectIds: Types.ObjectId[],
    session: ClientSession,
  ) {
    return this.notes
      .updateMany(
        { subjectId: { $in: subjectIds }, status: 'published' },
        { $set: { status: 'unavailable' } },
        { session },
      )
      .exec();
  }

  lockPublishedNote(id: string, subjectId: string, session: ClientSession) {
    return this.notes
      .findOneAndUpdate(
        { _id: id, subjectId, status: 'published' },
        { $set: { updated_at: new Date() } },
        { new: true, session, timestamps: false },
      )
      .exec();
  }

  createNote(
    dto: CreateNoteDto,
    authorId: string,
    attachments: NoteAttachment[],
    session?: ClientSession,
  ) {
    const { title, description, subjectId } = dto;
    const fields = { title, description, subjectId };
    if (session)
      return this.notes
        .create([{ ...fields, authorId, attachments }], { session })
        .then((notes) => notes[0]);
    return this.notes.create({ ...fields, authorId, attachments });
  }

  async listNotes(
    query: ListAllNotesQueryDto,
    mode: 'published' | 'mine' | 'all',
    authorId?: string,
    noteIds?: Types.ObjectId[],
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
      ...(noteIds ? { _id: { $in: noteIds } } : {}),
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

  addNoteAttachments(note: NoteDocument, attachments: NoteAttachment[]) {
    // O snapshot protege os limites validados pelo service de alterações concorrentes.
    return this.notes
      .findOneAndUpdate(
        { _id: note._id, __v: note.__v, status: note.status },
        { $push: { attachments: { $each: attachments } }, $inc: { __v: 1 } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  removeNoteAttachment(note: NoteDocument, attachmentId: string) {
    return this.notes
      .findOneAndUpdate(
        { _id: note._id, __v: note.__v, status: note.status },
        { $pull: { attachments: { id: attachmentId } }, $inc: { __v: 1 } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  async restoreNote(note: NoteDocument) {
    note.status = 'published';
    return note.save();
  }

  async deleteNote(note: NoteDocument): Promise<boolean> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const result = await this.notes
          .deleteOne(
            { _id: note._id, __v: note.__v, status: note.status },
            { session },
          )
          .exec();
        if (!result.deletedCount) return false;
        await this.links.deleteMany({ noteId: note._id }, { session }).exec();
        return true;
      });
    } finally {
      await session.endSession();
    }
  }
}
