import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model, Types } from 'mongoose';
import type { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import type { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import type { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { Subject } from '../models/subject.schema';

@Injectable()
export class SubjectsRepository {
  constructor(
    @InjectModel(Subject.name) private readonly subjects: Model<Subject>,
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

  deactivateSubject(id: string, session: ClientSession) {
    return this.subjects
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: { active: false } },
        { new: true, runValidators: true, session },
      )
      .exec();
  }
}
