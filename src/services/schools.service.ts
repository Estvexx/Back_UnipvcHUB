import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';

import { School, SchoolDocument } from '../models/school.schema';
import { CreateSchoolDto } from '../dto/schools/create-school.dto';
import { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';

@Injectable()
export class SchoolsService {
  constructor(
    @InjectModel(School.name)
    private readonly schoolModel: Model<School>,
  ) {}

  async create(dto: CreateSchoolDto): Promise<SchoolDocument> {
    return this.schoolModel.create(dto);
  }

  async findAll(query: ListSchoolsQueryDto) {
    const { page, limit, sortBy, order } = query;

    const filter = { active: true };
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
      throw new NotFoundException('Escola não encontrada.');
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
    return this.update(id, { active: false });
  }

  async restore(id: string): Promise<SchoolDocument> {
    const school = await this.schoolModel
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true } },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (!school) {
      throw new NotFoundException('Escola não encontrada ou já está ativa.');
    }

    return school;
  }
}
