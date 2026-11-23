import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateSchoolDto } from '../dto/schools/create-school.dto';
import type { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';
import type { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { SchoolsRepository } from '../repositories/schools.repository';

@Injectable()
export class SchoolsService {
  constructor(private readonly schoolsRepository: SchoolsRepository) {}

  create(dto: CreateSchoolDto) {
    return this.schoolsRepository.create(dto);
  }

  async findAll(query: ListSchoolsQueryDto, includeInactive = false) {
    const { page, limit } = query;
    const { data, total } = await this.schoolsRepository.findAll(
      query,
      includeInactive,
    );
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const school = await this.schoolsRepository.findActiveById(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrada.');
    }
    return school;
  }

  async update(id: string, dto: UpdateSchoolDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    }
    const school = await this.schoolsRepository.updateActive(id, dto);
    if (!school) {
      throw new NotFoundException('Polo não encontrado ou inativo.');
    }
    return school;
  }

  async remove(id: string) {
    const school = await this.schoolsRepository.deactivateWithDependents(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrado ou inativo.');
    }
    return school;
  }

  async restore(id: string) {
    const school = await this.schoolsRepository.restoreInactive(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrado ou já está ativo.');
    }
    return school;
  }
}
