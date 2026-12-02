import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model, Types } from 'mongoose';
import type { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import type { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import type { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { Note } from '../models/note.schema';
import { NoteRequest } from '../models/note-request.schema';
import { Subject } from '../models/subject.schema';

@Injectable()
export class SubjectsRepository {
  constructor(
    @InjectModel(Subject.name) private readonly subjects: Model<Subject>,
    @InjectModel(Note.name) private readonly notes: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(NoteRequest.name)
    private readonly noteRequests: Model<NoteRequest>,
  ) {}

  findSubjectById(id: string) {
    return this.subjects.findById(id).exec();
  }

  lockActiveSubject(id: string, session: ClientSession) {
    return this.subjects
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: { updated_at: new Date() } },
        { new: true, session, timestamps: false },
      )
      .exec();
  }

  listSubjectIds(
    courseIds: Types.ObjectId[],
    includeInactive: boolean,
    subjectId?: string,
    session?: ClientSession,
  ) {
    const query = this.subjects
      .find({
        ...(includeInactive ? {} : { active: true }),
        courseId: { $in: courseIds },
        ...(subjectId ? { _id: subjectId } : {}),
      })
      .select('_id');
    if (session) query.session(session);
    return query.lean().exec();
  }

  async listActiveSubjectIdsByCourses(
    courseIds: Types.ObjectId[],
    session: ClientSession,
  ) {
    const subjects = await this.listSubjectIds(
      courseIds,
      false,
      undefined,
      session,
    );
    return subjects.map((subject) => subject._id);
  }

  deactivateSubjectsByCourses(
    courseIds: Types.ObjectId[],
    session: ClientSession,
  ) {
    return this.subjects
      .updateMany(
        { courseId: { $in: courseIds }, active: true },
        { $set: { active: false } },
        { session },
      )
      .exec();
  }

  createSubject(dto: CreateSubjectDto) {
    return this.subjects.create(dto);
  }

  async listSubjects(query: ListSubjectsQueryDto, includeInactive: boolean) {
    const { page, limit, sortBy, order, courseId } = query;
    const filter = {
      ...(includeInactive ? {} : { active: true }),
      ...(courseId ? { courseId } : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.subjects
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.subjects.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  findActiveSubjectById(id: string) {
    return this.subjects.findOne({ _id: id, active: true }).exec();
  }
  findInactiveSubjectById(id: string) {
    return this.subjects.findOne({ _id: id, active: false }).exec();
  }
  updateActiveSubject(id: string, dto: UpdateSubjectDto) {
    return this.subjects
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }
  restoreInactiveSubject(id: string) {
    return this.subjects
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  /** Desativa a disciplina e indisponibiliza os seus apontamentos publicados. */
  async deactivateSubject(id: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const subject = await this.subjects
          .findOneAndUpdate(
            { _id: id, active: true },
            { $set: { active: false } },
            { new: true, runValidators: true, session },
          )
          .exec();
        if (!subject) return null;
        await this.notes
          .updateMany(
            { subjectId: subject._id, status: 'published' },
            { $set: { status: 'unavailable' } },
            { session },
          )
          .exec();
        await this.noteRequests
          .updateMany(
            { subjectId: subject._id, active: true },
            { $set: { active: false } },
            { session },
          )
          .exec();
        return subject;
      });
    } finally {
      await session.endSession();
    }
  }
}
