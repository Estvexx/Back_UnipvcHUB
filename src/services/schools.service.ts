import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateSchoolDto } from '../dto/schools/create-school.dto';
import type { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';
import type { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { SchoolsRepository } from '../repositories/schools.repository';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';

@Injectable()
export class SchoolsService {
  constructor(private readonly schoolsRepository: SchoolsRepository) {}

  createSchool(dto: CreateSchoolDto) {
    return this.schoolsRepository.createSchool(dto);
  }

  async listSchools(query: ListSchoolsQueryDto, includeInactive = false) {
    const { data, total } = await this.schoolsRepository.listSchools(
      query,
      includeInactive,
    );
    return createPaginatedResponse(data, total, query);
  }

  async findSchoolById(id: string) {
    const school = await this.schoolsRepository.findActiveSchoolById(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrado.');
    }
    return school;
  }

  async updateSchool(id: string, dto: UpdateSchoolDto) {
    if (Object.keys(dto).length === 0) {
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    }
    const school = await this.schoolsRepository.updateActiveSchool(id, dto);
    if (!school) {
      throw new NotFoundException('Polo não encontrado.');
    }
    return school;
  }

  async deactivateSchool(id: string) {
    const school = await this.schoolsRepository.deactivateSchool(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrado.');
    }
    return school;
  }

  async restoreSchool(id: string) {
    const school = await this.schoolsRepository.restoreInactiveSchool(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrado.');
    }
    return school;
  }
}
