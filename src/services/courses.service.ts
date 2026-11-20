import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { Course, CourseDocument } from '../models/course.schema';
import { School } from '../models/school.schema';
import { Subject } from '../models/subject.schema';
import { Note } from '../models/note.schema';
import { CreateCourseDto } from '../dto/courses/create-course.dto';
import { UpdateCourseDto } from '../dto/courses/update-course.dto';
import { ListCoursesQueryDto } from '../dto/courses/list-courses-query.dto';

@Injectable()
export class CoursesService {
  constructor(
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
    @InjectModel(School.name) private readonly schoolModel: Model<School>,
    @InjectModel(Subject.name) private readonly subjectModel: Model<Subject>,
    @InjectModel(Note.name) private readonly noteModel: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private async requireActiveSchool(id: string): Promise<void> {
    const school = await this.schoolModel.findById(id).exec();
    if (!school) throw new NotFoundException('Polo não encontrado.');
    if (!school.active) throw new ConflictException('O polo está inativo.');
  }

  async create(dto: CreateCourseDto): Promise<CourseDocument> {
    await this.requireActiveSchool(dto.schoolId);
    return this.courseModel.create(dto);
  }

  async findAll(query: ListCoursesQueryDto, includeInactive = false) {
    const { page, limit, sortBy, order, schoolId } = query;
    const filter = {
      ...(includeInactive ? {} : { active: true }),
      ...(schoolId ? { schoolId } : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.courseModel
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.courseModel.countDocuments(filter).exec(),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<CourseDocument> {
    const course = await this.courseModel
      .findOne({ _id: id, active: true })
      .exec();
    if (!course)
      throw new NotFoundException('Curso não encontrado ou inativo.');
    return course;
  }

  async update(id: string, dto: UpdateCourseDto): Promise<CourseDocument> {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const course = await this.courseModel
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
    if (!course)
      throw new NotFoundException('Curso não encontrado ou inativo.');
    return course;
  }

  async remove(id: string): Promise<CourseDocument> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const course = await this.courseModel
          .findOneAndUpdate(
            { _id: id, active: true },
            { $set: { active: false } },
            { new: true, session },
          )
          .exec();
        if (!course)
          throw new NotFoundException('Curso não encontrado ou inativo.');
        const subjects = await this.subjectModel
          .find({ courseId: course._id, active: true })
          .select('_id')
          .session(session)
          .lean()
          .exec();
        await this.noteModel
          .updateMany(
            {
              subjectId: { $in: subjects.map((subject) => subject._id) },
              status: 'published',
            },
            { $set: { status: 'unavailable' } },
            { session },
          )
          .exec();
        await this.subjectModel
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

  async restore(id: string): Promise<CourseDocument> {
    const course = await this.courseModel
      .findOne({ _id: id, active: false })
      .exec();
    if (!course)
      throw new NotFoundException('Curso não encontrado ou já está ativo.');
    await this.requireActiveSchool(course.schoolId.toString());
    const restored = await this.courseModel
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!restored)
      throw new NotFoundException('Curso não encontrado ou já está ativo.');
    return restored;
  }
}
