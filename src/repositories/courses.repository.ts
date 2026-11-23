import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { Connection, Model } from 'mongoose';
import type { CreateCourseDto } from '../dto/courses/create-course.dto';
import type { ListCoursesQueryDto } from '../dto/courses/list-courses-query.dto';
import type { UpdateCourseDto } from '../dto/courses/update-course.dto';
import { Course } from '../models/course.schema';
import { Note } from '../models/note.schema';
import { School } from '../models/school.schema';
import { Subject } from '../models/subject.schema';

@Injectable()
export class CoursesRepository {
  constructor(
    @InjectModel(Course.name) private readonly courses: Model<Course>,
    @InjectModel(School.name) private readonly schools: Model<School>,
    @InjectModel(Subject.name) private readonly subjects: Model<Subject>,
    @InjectModel(Note.name) private readonly notes: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  findSchoolById(id: string) {
    return this.schools.findById(id).exec();
  }

  create(dto: CreateCourseDto) {
    return this.courses.create(dto);
  }

  async findAll(query: ListCoursesQueryDto, includeInactive: boolean) {
    const { page, limit, sortBy, order, schoolId } = query;
    const filter = {
      ...(includeInactive ? {} : { active: true }),
      ...(schoolId ? { schoolId } : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.courses
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.courses.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  findActiveById(id: string) {
    return this.courses.findOne({ _id: id, active: true }).exec();
  }

  findInactiveById(id: string) {
    return this.courses.findOne({ _id: id, active: false }).exec();
  }

  updateActive(id: string, dto: UpdateCourseDto) {
    return this.courses
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }

  restoreInactive(id: string) {
    return this.courses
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
        const course = await this.courses
          .findOneAndUpdate(
            { _id: id, active: true },
            { $set: { active: false } },
            { new: true, session },
          )
          .exec();
        if (!course) return null;
        const subjects = await this.subjects
          .find({ courseId: course._id, active: true })
          .select('_id')
          .session(session)
          .lean()
          .exec();
        await this.notes
          .updateMany(
            {
              subjectId: { $in: subjects.map((subject) => subject._id) },
              status: 'published',
            },
            { $set: { status: 'unavailable' } },
            { session },
          )
          .exec();
        await this.subjects
          .updateMany(
            { courseId: course._id, active: true },
            { $set: { active: false } },
            { session },
          )
          .exec();
        return course;
      });
    } finally {
      await session.endSession();
    }
  }
}
