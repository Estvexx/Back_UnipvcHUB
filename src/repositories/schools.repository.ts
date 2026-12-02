import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model } from 'mongoose';
import type { CreateSchoolDto } from '../dto/schools/create-school.dto';
import type { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';
import type { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { School } from '../models/school.schema';

@Injectable()
export class SchoolsRepository {
  constructor(
    @InjectModel(School.name) private readonly schoolModel: Model<School>,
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

  deactivateSchool(id: string, session: ClientSession) {
    return this.schoolModel
      .findOneAndUpdate(
        { _id: id, active: true },
        { $set: { active: false } },
        { new: true, session },
      )
      .exec();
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
