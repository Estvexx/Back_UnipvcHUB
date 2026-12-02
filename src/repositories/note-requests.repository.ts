import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model, Types } from 'mongoose';
import type { CreateNoteRequestDto } from '../dto/note-requests/create-note-request.dto';
import type { ListNoteRequestsQueryDto } from '../dto/note-requests/list-note-requests-query.dto';
import type { UpdateNoteRequestDto } from '../dto/note-requests/update-note-request.dto';
import { NoteRequest } from '../models/note-request.schema';
import { RequestNote } from '../models/request-note.schema';
import { CoursesRepository } from './courses.repository';
import { SubjectsRepository } from './subjects.repository';

@Injectable()
export class NoteRequestsRepository {
  constructor(
    @InjectModel(NoteRequest.name)
    private readonly requests: Model<NoteRequest>,
    @InjectModel(RequestNote.name) private readonly links: Model<RequestNote>,
    @InjectConnection() private readonly connection: Connection,
    private readonly courses: CoursesRepository,
    private readonly subjects: SubjectsRepository,
  ) {}

  async createNoteRequest(dto: CreateNoteRequestDto, authorId: string) {
    return this.withTransaction(async (session) => {
      const subject = await this.subjects.lockActiveSubject(
        dto.subjectId,
        session,
      );
      if (!subject) return null;
      const [request] = await this.requests.create([{ ...dto, authorId }], {
        session,
      });
      return request;
    });
  }

  findActiveNoteRequestById(id: string) {
    return this.requests.findOne({ _id: id, active: true }).exec();
  }

  async listNoteRequests(query: ListNoteRequestsQueryDto, authorId?: string) {
    const { page, limit, sortBy, order, subjectId, courseId } = query;
    const courses = await this.courses.listCourseIds(false, courseId);
    const subjects = await this.subjects.listSubjectIds(
      courses.map((c) => c._id),
      false,
      subjectId,
    );
    const filter = {
      active: true,
      subjectId: { $in: subjects.map((s) => s._id) },
      ...(authorId ? { authorId } : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.requests
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.requests.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  updateActiveNoteRequest(id: string, dto: UpdateNoteRequestDto) {
    return this.requests
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }

  deactivateNoteRequest(id: string) {
    return this.requests
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: { active: false } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  deactivateNoteRequestsBySubjects(
    subjectIds: Types.ObjectId[],
    session: ClientSession,
  ) {
    return this.requests
      .updateMany(
        { subjectId: { $in: subjectIds }, active: true },
        { $set: { active: false } },
        { session },
      )
      .exec();
  }

  async withTransaction<T>(
    operation: (session: ClientSession) => Promise<T>,
  ): Promise<T> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(() => operation(session));
    } finally {
      await session.endSession();
    }
  }

  async lockActiveNoteRequest(
    id: string,
    subjectId: string,
    session: ClientSession,
  ) {
    return this.requests
      .findOneAndUpdate(
        { _id: id, subjectId, active: true },
        { $set: { updated_at: new Date() } },
        { new: true, session, timestamps: false },
      )
      .exec();
  }

  async createRequestNote(
    requestId: string,
    noteId: string,
    session: ClientSession,
  ) {
    await this.links.create([{ requestId, noteId }], { session });
  }

  async removeRequestNote(requestId: string, noteId: string) {
    return this.links.deleteOne({ requestId, noteId }).exec();
  }

  async listRequestNoteIds(requestId: string) {
    return this.links.find({ requestId }).select('noteId').lean().exec();
  }
}
