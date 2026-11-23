import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { CreateCourseDto } from '../dto/courses/create-course.dto';
import type { ListCoursesQueryDto } from '../dto/courses/list-courses-query.dto';
import type { UpdateCourseDto } from '../dto/courses/update-course.dto';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import { CoursesRepository } from '../repositories/courses.repository';
import { SchoolsRepository } from '../repositories/schools.repository';

@Injectable()
export class CoursesService {
  constructor(
    private readonly coursesRepository: CoursesRepository,
    private readonly schoolsRepository: SchoolsRepository,
  ) {}

  private async validateSchoolIsActive(id: string): Promise<void> {
    if (!(await this.schoolsRepository.isSchoolActive(id)))
      throw new NotFoundException('Polo não encontrado.');
  }

  async createCourse(dto: CreateCourseDto) {
    await this.validateSchoolIsActive(dto.schoolId);
    return this.coursesRepository.createCourse(dto);
  }

  async listCourses(query: ListCoursesQueryDto, includeInactive = false) {
    const { data, total } = await this.coursesRepository.listCourses(
      query,
      includeInactive,
    );
    return createPaginatedResponse(data, total, query);
  }

  async findCourseById(id: string) {
    const course = await this.coursesRepository.findActiveCourseById(id);
    if (!course) throw new NotFoundException('Curso não encontrado.');
    return course;
  }

  async updateCourse(id: string, dto: UpdateCourseDto) {
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    const course = await this.coursesRepository.updateActiveCourse(id, dto);
    if (!course) throw new NotFoundException('Curso não encontrado.');
    return course;
  }

  async deactivateCourse(id: string) {
    const course = await this.coursesRepository.deactivateCourse(id);
    if (!course) throw new NotFoundException('Curso não encontrado.');
    return course;
  }

  async restoreCourse(id: string) {
    const course = await this.coursesRepository.findInactiveCourseById(id);
    if (!course) throw new NotFoundException('Curso não encontrado.');
    await this.validateSchoolIsActive(course.schoolId.toString());
    const restored = await this.coursesRepository.restoreInactiveCourse(id);
    if (!restored) throw new NotFoundException('Curso não encontrado.');
    return restored;
  }
}
