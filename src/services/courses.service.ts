import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateCourseDto } from '../dto/courses/create-course.dto';
import type { ListCoursesQueryDto } from '../dto/courses/list-courses-query.dto';
import type { UpdateCourseDto } from '../dto/courses/update-course.dto';
import { CoursesRepository } from '../repositories/courses.repository';

@Injectable()
export class CoursesService {
  constructor(private readonly courses: CoursesRepository) {}

  private async requireActiveSchool(id: string): Promise<void> {
    const school = await this.courses.findSchoolById(id);
    if (!school) throw new NotFoundException('Polo não encontrado.');
    if (!school.active) throw new ConflictException('O polo está inativo.');
  }

  async create(dto: CreateCourseDto) {
    await this.requireActiveSchool(dto.schoolId);
    return this.courses.create(dto);
  }

  async findAll(query: ListCoursesQueryDto, includeInactive = false) {
    const { page, limit } = query;
    const { data, total } = await this.courses.findAll(query, includeInactive);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const course = await this.courses.findActiveById(id);
    if (!course)
      throw new NotFoundException('Curso não encontrado ou inativo.');
    return course;
  }

  async update(id: string, dto: UpdateCourseDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const course = await this.courses.updateActive(id, dto);
    if (!course)
      throw new NotFoundException('Curso não encontrado ou inativo.');
    return course;
  }

  async remove(id: string) {
    const course = await this.courses.deactivateWithDependents(id);
    if (!course)
      throw new NotFoundException('Curso não encontrado ou inativo.');
    return course;
  }

  async restore(id: string) {
    const course = await this.courses.findInactiveById(id);
    if (!course)
      throw new NotFoundException('Curso não encontrado ou já está ativo.');
    await this.requireActiveSchool(course.schoolId.toString());
    const restored = await this.courses.restoreInactive(id);
    if (!restored)
      throw new NotFoundException('Curso não encontrado ou já está ativo.');
    return restored;
  }
}
