import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectConnection } from "@nestjs/mongoose";
import type { Connection } from "mongoose";
import { ensureNonEmptyUpdate } from "../common/validation/ensure-non-empty-update";
import type { CreateSubjectDto } from "../dto/subjects/create-subject.dto";
import type { ListSubjectsQueryDto } from "../dto/subjects/list-subjects-query.dto";
import type { UpdateSubjectDto } from "../dto/subjects/update-subject.dto";
import { createPaginatedResponse } from "../common/pagination/create-paginated-response";
import { CoursesRepository } from "../repositories/courses.repository";
import { NotesRepository } from "../repositories/notes.repository";
import { NoteRequestsRepository } from "../repositories/note-requests.repository";
import { SchoolsRepository } from "../repositories/schools.repository";
import { SubjectsRepository } from "../repositories/subjects.repository";

@Injectable()
export class SubjectsService {
  constructor(
    private readonly subjectsRepository: SubjectsRepository,
    private readonly coursesRepository: CoursesRepository,
    private readonly schoolsRepository: SchoolsRepository,
    private readonly notesRepository: NotesRepository,
    private readonly noteRequestsRepository: NoteRequestsRepository,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private async validateCourseAndSchoolAreActive(id: string): Promise<void> {
    const course = await this.coursesRepository.findCourseById(id);
    if (!course?.active) throw new NotFoundException("Curso não encontrado.");
    if (
      !(await this.schoolsRepository.isSchoolActive(course.schoolId.toString()))
    )
      throw new NotFoundException("Polo não encontrado.");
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
    if (!subject) throw new NotFoundException("Disciplina não encontrada.");
    return subject;
  }

  async updateSubject(id: string, dto: UpdateSubjectDto) {
    ensureNonEmptyUpdate(dto);
    const subject = await this.subjectsRepository.updateActiveSubject(id, dto);
    if (!subject) throw new NotFoundException("Disciplina não encontrada.");
    return subject;
  }

  /** Desativa a disciplina e os pedidos ativos e indisponibiliza apontamentos publicados. */
  async deactivateSubject(id: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const subject = await this.subjectsRepository.deactivateSubject(
          id,
          session,
        );
        if (!subject) {
          throw new NotFoundException("Disciplina não encontrada.");
        }

        await this.notesRepository.markPublishedNotesUnavailableBySubjects(
          [subject._id],
          session,
        );
        await this.noteRequestsRepository.deactivateNoteRequestsBySubjects(
          [subject._id],
          session,
        );
        return subject;
      });
    } finally {
      await session.endSession();
    }
  }

  async restoreSubject(id: string) {
    const subject = await this.subjectsRepository.findInactiveSubjectById(id);
    if (!subject) throw new NotFoundException("Disciplina não encontrada.");
    await this.validateCourseAndSchoolAreActive(subject.courseId.toString());
    const restored = await this.subjectsRepository.restoreInactiveSubject(id);
    if (!restored) throw new NotFoundException("Disciplina não encontrada.");
    return restored;
  }
}
