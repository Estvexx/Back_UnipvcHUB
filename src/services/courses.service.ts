import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import type { Connection } from "mongoose";
import { ensureNonEmptyUpdate } from "../common/validation/ensure-non-empty-update";
import type { CreateCourseDto } from "../dto/courses/create-course.dto";
import type { ListCoursesQueryDto } from "../dto/courses/list-courses-query.dto";
import type { UpdateCourseDto } from "../dto/courses/update-course.dto";
import { createPaginatedResponse } from "../common/pagination/create-paginated-response";
import { CoursesRepository } from "../repositories/courses.repository";
import { NotesRepository } from "../repositories/notes.repository";
import { NoteRequestsRepository } from "../repositories/note-requests.repository";
import { SchoolsRepository } from "../repositories/schools.repository";
import { SubjectsRepository } from "../repositories/subjects.repository";

@Injectable()
export class CoursesService {
  constructor(
    private readonly coursesRepository: CoursesRepository,
    private readonly schoolsRepository: SchoolsRepository,
    private readonly subjectsRepository: SubjectsRepository,
    private readonly notesRepository: NotesRepository,
    private readonly noteRequestsRepository: NoteRequestsRepository,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private async validateSchoolIsActive(id: string): Promise<void> {
    if (!(await this.schoolsRepository.isSchoolActive(id)))
      throw new NotFoundException("Polo não encontrado.");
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
    if (!course) throw new NotFoundException("Curso não encontrado.");
    return course;
  }

  async updateCourse(id: string, dto: UpdateCourseDto) {
    ensureNonEmptyUpdate(dto);
    const course = await this.coursesRepository.updateActiveCourse(id, dto);
    if (!course) throw new NotFoundException("Curso não encontrado.");
    return course;
  }

  /** Desativa o curso, as disciplinas e os pedidos ativos e indisponibiliza apontamentos publicados. */
  async deactivateCourse(id: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const course = await this.coursesRepository.deactivateCourse(
          id,
          session,
        );
        if (!course) {
          throw new NotFoundException("Curso não encontrado.");
        }

        const subjectIds =
          await this.subjectsRepository.listActiveSubjectIdsByCourses(
            [course._id],
            session,
          );
        await this.notesRepository.markPublishedNotesUnavailableBySubjects(
          subjectIds,
          session,
        );
        await this.noteRequestsRepository.deactivateNoteRequestsBySubjects(
          subjectIds,
          session,
        );
        await this.subjectsRepository.deactivateSubjectsByCourses(
          [course._id],
          session,
        );
        return course;
      });
    } finally {
      await session.endSession();
    }
  }

  async restoreCourse(id: string) {
    const course = await this.coursesRepository.findInactiveCourseById(id);
    if (!course) throw new NotFoundException("Curso não encontrado.");
    await this.validateSchoolIsActive(course.schoolId.toString());
    const restored = await this.coursesRepository.restoreInactiveCourse(id);
    if (!restored) throw new NotFoundException("Curso não encontrado.");
    return restored;
  }
}
