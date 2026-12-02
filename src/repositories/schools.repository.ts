import { Injectable } from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Connection, Model } from 'mongoose';
import type { CreateSchoolDto } from '../dto/schools/create-school.dto';
import type { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';
import type { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { Course } from '../models/course.schema';
import { Note } from '../models/note.schema';
import { NoteRequest } from '../models/note-request.schema';
import { School } from '../models/school.schema';
import { Space } from '../models/space.schema';
import { Subject } from '../models/subject.schema';

@Injectable()
export class SchoolsRepository {
  constructor(
    @InjectModel(School.name) private readonly schoolModel: Model<School>,
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
    @InjectModel(Subject.name) private readonly subjectModel: Model<Subject>,
    @InjectModel(Space.name) private readonly spaceModel: Model<Space>,
    @InjectModel(Note.name) private readonly noteModel: Model<Note>,
    @InjectConnection() private readonly connection: Connection,
    @InjectModel(NoteRequest.name)
    private readonly noteRequests: Model<NoteRequest>,
  ) {}

  async isSchoolActive(id: string): Promise<boolean> {
    return (await this.schoolModel.exists({ _id: id, active: true })) !== null;
  }

  createSchool(dto: CreateSchoolDto) {
    return this.schoolModel.create(dto);
  }

  /** Serializa a associação de espaços com a cascata de desativação do polo. */
  async lockActiveSchoolForSpace(id: string, session: ClientSession) {
    const result = await this.schoolModel
      .updateOne(
        { _id: id, active: true },
        { $inc: { __v: 1 } },
        { session, timestamps: false },
      )
      .exec();
    return result.matchedCount === 1;
  }

  async listSchools(query: ListSchoolsQueryDto, includeInactive: boolean) {
    const { page, limit, sortBy, order } = query;
    const filter = includeInactive ? {} : { active: true };
    const direction: 1 | -1 = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.schoolModel
        .find(filter)
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.schoolModel.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  findActiveSchoolById(id: string) {
    return this.schoolModel.findOne({ _id: id, active: true }).exec();
  }

  updateActiveSchool(id: string, dto: UpdateSchoolDto) {
    return this.schoolModel
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }

  /** Desativa o polo, cursos, disciplinas e espaços, e indisponibiliza apontamentos. */
  async deactivateSchool(id: string) {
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
        if (!school) return null;

        const courses = await this.courseModel
          .find({ schoolId: school._id, active: true })
          .select('_id')
          .session(session)
          .lean()
          .exec();
        const courseIds = courses.map((course) => course._id);
        const subjects = await this.subjectModel
          .find({ courseId: { $in: courseIds }, active: true })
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
        await this.noteRequests
          .updateMany(
            {
              subjectId: { $in: subjects.map((subject) => subject._id) },
              active: true,
            },
            { $set: { active: false } },
            { session },
          )
          .exec();
        await this.subjectModel
          .updateMany(
            { courseId: { $in: courseIds }, active: true },
            { $set: { active: false } },
            { session },
          )
          .exec();
        await this.courseModel
          .updateMany(
            { schoolId: school._id, active: true },
            { $set: { active: false } },
            { session },
          )
          .exec();
        await this.spaceModel
          .updateMany(
            { schoolId: school._id, active: { $ne: false } },
            { $set: { active: false } },
            { session },
          )
          .exec();
        return school;
      });
    } finally {
      await session.endSession();
    }
  }

  restoreInactiveSchool(id: string) {
    return this.schoolModel
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        { new: true, runValidators: true },
      )
      .exec();
  }
}
