import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import type { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import type { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import { CoursesRepository } from '../repositories/courses.repository';
import { SchoolsRepository } from '../repositories/schools.repository';
import { SubjectsRepository } from '../repositories/subjects.repository';

@Injectable()
export class SubjectsService {
  constructor(
    private readonly subjectsRepository: SubjectsRepository,
    private readonly coursesRepository: CoursesRepository,
    private readonly schoolsRepository: SchoolsRepository,
  ) {}

  private async validateCourseAndSchoolAreActive(id: string): Promise<void> {
    const course = await this.coursesRepository.findCourseById(id);
    if (!course?.active)
      throw new NotFoundException('Curso não encontrado.');
    if (
      !(await this.schoolsRepository.isSchoolActive(course.schoolId.toString()))
    )
      throw new NotFoundException('Polo não encontrado.');
  }

  async createSubject(dto: CreateSubjectDto) {
    await this.validateCourseAndSchoolAreActive(dto.courseId);
    return this.subjectsRepository.createSubject(dto);
  }

  async listSubjects(query: ListSubjectsQueryDto, includeInactive = false) {
    const { data, total } = await this.subjectsRepository.listSubjects(
      query,
      includeInactive,
    );
    return createPaginatedResponse(data, total, query);
  }

  async findSubjectById(id: string) {
    const subject = await this.subjectsRepository.findActiveSubjectById(id);
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada.');
    return subject;
  }

  async updateSubject(id: string, dto: UpdateSubjectDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const subject = await this.subjectsRepository.updateActiveSubject(id, dto);
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada.');
    return subject;
  }

  async deactivateSubject(id: string) {
    const subject = await this.subjectsRepository.deactivateSubject(id);
    if (!subject)
      throw new NotFoundException('Disciplina não encontrada.');
    return subject;
  }

  async restoreSubject(id: string) {
    const subject = await this.subjectsRepository.findInactiveSubjectById(id);
    if (!subject)
      throw new NotFoundException(
        'Disciplina não encontrada.',
      );
    await this.validateCourseAndSchoolAreActive(subject.courseId.toString());
    const restored = await this.subjectsRepository.restoreInactiveSubject(id);
    if (!restored)
      throw new NotFoundException(
        'Disciplina não encontrada.',
      );
    return restored;
  }
}
