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

@Injectable()
export class SchoolsService {
  constructor(
    @InjectModel(School.name)
    private readonly schoolModel: Model<School>,
  ) {}

  async create(dto: CreateSchoolDto): Promise<SchoolDocument> {
    return this.schoolModel.create(dto);
  }

  async findAll(): Promise<SchoolDocument[]> {
    return this.schoolModel.find().sort({ name: 1 }).exec();
  }

  async findOne(id: string): Promise<SchoolDocument> {
    const school = await this.schoolModel.findById(id).exec();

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
      .findByIdAndUpdate(
        id,
        { $set: dto },
        {
          new: true,
          runValidators: true,
        },
      )
      .exec();

    if (!school) {
      throw new NotFoundException('Escola não encontrada.');
    }

    return school;
  }

  async remove(id: string): Promise<SchoolDocument> {
    return this.update(id, { active: false });
  }
}
