import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model, Types } from 'mongoose';
import type { CreateCourseDto } from '../dto/courses/create-course.dto';
import type { ListCoursesQueryDto } from '../dto/courses/list-courses-query.dto';
import type { UpdateCourseDto } from '../dto/courses/update-course.dto';
import { Course } from '../models/course.schema';

@Injectable()
export class CoursesRepository {
  constructor(
    @InjectModel(Course.name) private readonly courses: Model<Course>,
  ) {}

  findCourseById(id: string) {
    return this.courses.findById(id).exec();
  }

  async isCourseActive(id: string): Promise<boolean> {
    return (await this.courses.exists({ _id: id, active: true })) !== null;
  }

  listCourseIds(includeInactive: boolean, courseId?: string) {
    return this.courses
      .find({
        ...(includeInactive ? {} : { active: true }),
        ...(courseId ? { _id: courseId } : {}),
      })
      .select('_id')
      .lean()
      .exec();
  }

  createCourse(dto: CreateCourseDto) {
    return this.courses.create(dto);
  }

  async listActiveCourseIdsBySchool(
    schoolId: Types.ObjectId,
    session: ClientSession,
  ) {
    const courses = await this.courses
      .find({ schoolId, active: true })
      .select('_id')
      .session(session)
      .lean()
      .exec();
    return courses.map((course) => course._id);
  }

  deactivateCoursesBySchool(schoolId: Types.ObjectId, session: ClientSession) {
    return this.courses
      .updateMany(
        { schoolId, active: true },
        { $set: { active: false } },
        { session },
      )
      .exec();
  }

  async listCourses(query: ListCoursesQueryDto, includeInactive: boolean) {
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

  findActiveCourseById(id: string) {
    return this.courses.findOne({ _id: id, active: true }).exec();
  }

  findInactiveCourseById(id: string) {
    return this.courses.findOne({ _id: id, active: false }).exec();
  }

  updateActiveCourse(id: string, dto: UpdateCourseDto) {
    return this.courses
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }

  restoreInactiveCourse(id: string) {
    return this.courses
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  deactivateCourse(id: string, session: ClientSession) {
    return this.courses
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: { active: false } },
        { new: true, session },
      )
      .exec();
  }
}
