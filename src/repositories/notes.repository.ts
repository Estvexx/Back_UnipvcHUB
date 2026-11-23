import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { Model, Types } from 'mongoose';
import type { CreateNoteDto } from '../dto/notes/create-note.dto';
import type { ListAllNotesQueryDto } from '../dto/notes/list-all-notes-query.dto';
import type { UpdateNoteDto } from '../dto/notes/update-note.dto';
import { Course } from '../models/course.schema';
import { Note, NoteAttachment, NoteDocument } from '../models/note.schema';
import { Subject } from '../models/subject.schema';

@Injectable()
export class NotesRepository {
  constructor(
    @InjectModel(Note.name) private readonly notes: Model<Note>,
    @InjectModel(Subject.name) private readonly subjects: Model<Subject>,
    @InjectModel(Course.name) private readonly courses: Model<Course>,
  ) {}

  findSubjectById(id: string) {
    return this.subjects.findById(id).exec();
  }
  findCourseById(id: string) {
    return this.courses.findById(id).exec();
  }
  findById(id: string) {
    return this.notes.findById(id).exec();
  }

  create(dto: CreateNoteDto, authorId: string, attachments: NoteAttachment[]) {
    return this.notes.create({ ...dto, authorId, attachments });
  }

  async findAll(
    query: ListAllNotesQueryDto,
    mode: 'published' | 'mine' | 'all',
    authorId?: string,
  ) {
    const { page, limit, sortBy, order, courseId, subjectId, status } = query;
    const includeUnavailable = mode === 'all';
    let subjectIds: Types.ObjectId[] | undefined;
    if (!includeUnavailable || courseId) {
      const courses = await this.courses
        .find({
          ...(includeUnavailable ? {} : { active: true }),
          ...(courseId ? { _id: courseId } : {}),
        })
        .select('_id')
        .lean()
        .exec();
      const subjects = await this.subjects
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

  async update(note: NoteDocument, dto: UpdateNoteDto) {
    note.set(dto);
    return note.save();
  }

  async addAttachments(note: NoteDocument, attachments: NoteAttachment[]) {
    note.attachments.push(...attachments);
    return note.save();
  }

  async removeAttachment(note: NoteDocument, attachmentId: string) {
    note.attachments = note.attachments.filter(
      (item) => item.id.toString() !== attachmentId,
    );
    return note.save();
  }

  async restore(note: NoteDocument) {
    note.status = 'published';
    return note.save();
  }

  async remove(note: NoteDocument): Promise<void> {
    await note.deleteOne();
  }
}
