import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import type { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import type { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import type { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { Course } from '../models/course.schema';
import { Note } from '../models/note.schema';
import { School } from '../models/school.schema';
import { Subject } from '../models/subject.schema';

@Injectable()
export class SubjectsRepository {
  constructor(
    @InjectModel(Subject.name) private readonly subjects: Model<Subject>,
    @InjectModel(Course.name) private readonly courses: Model<Course>,
    @InjectModel(School.name) private readonly schools: Model<School>,
    @InjectModel(Note.name) private readonly notes: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  findCourseById(id: string) {
    return this.courses.findById(id).exec();
  }
  findSchoolById(id: string) {
    return this.schools.findById(id).exec();
  }
  create(dto: CreateSubjectDto) {
    return this.subjects.create(dto);
  }

  async findAll(query: ListSubjectsQueryDto, includeInactive: boolean) {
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

  findActiveById(id: string) {
    return this.subjects.findOne({ _id: id, active: true }).exec();
  }
  findInactiveById(id: string) {
    return this.subjects.findOne({ _id: id, active: false }).exec();
  }
  updateActive(id: string, dto: UpdateSubjectDto) {
    return this.subjects
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }
  restoreInactive(id: string) {
    return this.subjects
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  async deactivateWithDependents(id: string) {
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
        return subject;
      });
    } finally {
      await session.endSession();
    }
  }
}
