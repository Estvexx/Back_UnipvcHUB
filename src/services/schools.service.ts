import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';

import { School, SchoolDocument } from '../models/school.schema';
import { CreateSchoolDto } from '../dto/schools/create-school.dto';
import { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';
import { Course } from '../models/course.schema';
import { Subject } from '../models/subject.schema';
import { Space } from '../models/space.schema';
import { Note } from '../models/note.schema';

@Injectable()
export class SchoolsService {
  constructor(
    @InjectModel(School.name)
    private readonly schoolModel: Model<School>,
    @InjectModel(Course.name)
    private readonly courseModel: Model<Course>,
    @InjectModel(Subject.name)
    private readonly subjectModel: Model<Subject>,
    @InjectModel(Space.name)
    private readonly spaceModel: Model<Space>,
    @InjectModel(Note.name)
    private readonly noteModel: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  async create(dto: CreateSchoolDto): Promise<SchoolDocument> {
    return this.schoolModel.create(dto);
  }

  async findAll(query: ListSchoolsQueryDto, includeInactive = false) {
    const { page, limit, sortBy, order } = query;

    const filter = includeInactive ? {} : { active: true };
    const skip = (page - 1) * limit;
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;

    const [data, total] = await Promise.all([
      this.schoolModel
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip(skip)
        .limit(limit)
        .exec(),

      this.schoolModel.countDocuments(filter).exec(),
    ]);

    return {
      data,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  async findOne(id: string): Promise<SchoolDocument> {
    const school = await this.schoolModel
      .findOne({ _id: id, active: true })
      .exec();

    if (!school) {
      throw new NotFoundException('Polo não encontrada.');
    }

    return school;
  }

  async update(id: string, dto: UpdateSchoolDto): Promise<SchoolDocument> {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    }

    const school = await this.schoolModel
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (!school) {
      throw new NotFoundException('Polo não encontrado ou inativo.');
    }

    return school;
  }

  async remove(id: string): Promise<SchoolDocument> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const school = await this.schoolModel
          .findOneAndUpdate(
            { _id: id, active: true },
            { $set: { active: false } },
            { new: true, session },
          )
          .exec();
        if (!school) {
          throw new NotFoundException('Polo não encontrado ou inativo.');
        }

        const courses = await this.courseModel
          .find({ schoolId: school._id, active: true })
          .select('_id')
          .session(session)
          .lean()
          .exec();
        const changes = { $set: { active: false } };
        const subjects = await this.subjectModel
          .find({
            courseId: { $in: courses.map((course) => course._id) },
            active: true,
          })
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
            {
              courseId: { $in: courses.map((course) => course._id) },
              active: true,
            },
            changes,
            { session },
          )
          .exec();
        await this.courseModel
          .updateMany({ schoolId: school._id, active: true }, changes, {
            session,
          })
          .exec();
        await this.spaceModel
          .updateMany(
            { schoolId: school._id, active: { $ne: false } },
            changes,
            { session },
          )
          .exec();
        return school;
      });
    } finally {
      await session.endSession();
    }
  }

  async restore(id: string): Promise<SchoolDocument> {
    const school = await this.schoolModel
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!school) {
      throw new NotFoundException('Polo não encontrado ou já está ativo.');
    }
    return school;
  }
}
