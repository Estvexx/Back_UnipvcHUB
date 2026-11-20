import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model } from 'mongoose';
import { Course } from '../models/course.schema';
import { School } from '../models/school.schema';
import { Subject, SubjectDocument } from '../models/subject.schema';
import { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import { Note } from '../models/note.schema';

@Injectable()
export class SubjectsService {
  constructor(
    @InjectModel(Subject.name) private readonly subjectModel: Model<Subject>,
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
    @InjectModel(School.name) private readonly schoolModel: Model<School>,
    @InjectModel(Note.name) private readonly noteModel: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private async requireActiveCourse(id: string): Promise<void> {
    const course = await this.courseModel.findById(id).exec();
    if (!course) throw new NotFoundException('Curso não encontrado.');
    if (!course.active) throw new ConflictException('O curso está inativo.');
    const school = await this.schoolModel.findById(course.schoolId).exec();
    if (!school) throw new NotFoundException('Polo não encontrado.');
    if (!school.active) throw new ConflictException('O polo está inativo.');
  }

  async create(dto: CreateSubjectDto): Promise<SubjectDocument> {
    await this.requireActiveCourse(dto.courseId);
    return this.subjectModel.create(dto);
  }

  async findAll(query: ListSubjectsQueryDto, includeInactive = false) {
    const { page, limit, sortBy, order, courseId } = query;
    const filter = {
      ...(includeInactive ? {} : { active: true }),
      ...(courseId ? { courseId } : {}),
    };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.subjectModel
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.subjectModel.countDocuments(filter).exec(),
    ]);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<SubjectDocument> {
    const subject = await this.subjectModel
      .findOne({ _id: id, active: true })
      .exec();
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada ou inativa.');
    return subject;
  }

  async update(id: string, dto: UpdateSubjectDto): Promise<SubjectDocument> {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const subject = await this.subjectModel
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada ou inativa.');
    return subject;
  }

  async remove(id: string): Promise<SubjectDocument> {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const subject = await this.subjectModel
          .findOneAndUpdate(
            { _id: id, active: true },
            { $set: { active: false } },
            { new: true, runValidators: true, session },
          )
          .exec();
        if (!subject)
          throw new NotFoundException('Disciplina não encontrada ou inativa.');
        await this.noteModel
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

  async restore(id: string): Promise<SubjectDocument> {
    const subject = await this.subjectModel
      .findOne({ _id: id, active: false })
      .exec();
    if (!subject)
      throw new NotFoundException(
        'Disciplina não encontrada ou já está ativa.',
      );
    await this.requireActiveCourse(subject.courseId.toString());
    const restored = await this.subjectModel
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
    if (!restored)
      throw new NotFoundException(
        'Disciplina não encontrada ou já está ativa.',
      );
    return restored;
  }
}
