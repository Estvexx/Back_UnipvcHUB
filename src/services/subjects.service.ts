import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import type { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import type { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { SubjectsRepository } from '../repositories/subjects.repository';

@Injectable()
export class SubjectsService {
  constructor(private readonly subjects: SubjectsRepository) {}

  private async requireActiveCourse(id: string): Promise<void> {
    const course = await this.subjects.findCourseById(id);
    if (!course) throw new NotFoundException('Curso não encontrado.');
    if (!course.active) throw new ConflictException('O curso está inativo.');
    const school = await this.subjects.findSchoolById(
      course.schoolId.toString(),
    );
    if (!school) throw new NotFoundException('Polo não encontrado.');
    if (!school.active) throw new ConflictException('O polo está inativo.');
  }

  async create(dto: CreateSubjectDto) {
    await this.requireActiveCourse(dto.courseId);
    return this.subjects.create(dto);
  }

  async findAll(query: ListSubjectsQueryDto, includeInactive = false) {
    const { page, limit } = query;
    const { data, total } = await this.subjects.findAll(query, includeInactive);
    return {
      data,
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string) {
    const subject = await this.subjects.findActiveById(id);
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada ou inativa.');
    return subject;
  }

  async update(id: string, dto: UpdateSubjectDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const subject = await this.subjects.updateActive(id, dto);
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada ou inativa.');
    return subject;
  }

  async remove(id: string) {
    const subject = await this.subjects.deactivateWithDependents(id);
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada ou inativa.');
    return subject;
  }

  async restore(id: string) {
    const subject = await this.subjects.findInactiveById(id);
    if (!subject)
      throw new NotFoundException(
        'Disciplina não encontrada ou já está ativa.',
      );
    await this.requireActiveCourse(subject.courseId.toString());
    const restored = await this.subjects.restoreInactive(id);
    if (!restored)
      throw new NotFoundException(
        'Disciplina não encontrada ou já está ativa.',
      );
    return restored;
  }
}
