import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { Connection } from 'mongoose';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import type { CreateSchoolDto } from '../dto/schools/create-school.dto';
import type { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';
import type { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { CoursesRepository } from '../repositories/courses.repository';
import { NotesRepository } from '../repositories/notes.repository';
import { NoteRequestsRepository } from '../repositories/note-requests.repository';
import { SchoolsRepository } from '../repositories/schools.repository';
import { SpacesRepository } from '../repositories/spaces.repository';
import { SubjectsRepository } from '../repositories/subjects.repository';

@Injectable()
export class SchoolsService {
  constructor(
    private readonly schoolsRepository: SchoolsRepository,
    private readonly coursesRepository: CoursesRepository,
    private readonly subjectsRepository: SubjectsRepository,
    private readonly notesRepository: NotesRepository,
    private readonly noteRequestsRepository: NoteRequestsRepository,
    private readonly spacesRepository: SpacesRepository,
    @InjectConnection() private readonly connection: Connection,
  ) {}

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

  /** Desativa o polo e os dependentes ativos e indisponibiliza apontamentos publicados. */
  async deactivateSchool(id: string) {
    const session = await this.connection.startSession();
    try {
      return await session.withTransaction(async () => {
        const school = await this.schoolsRepository.deactivateSchool(
          id,
          session,
        );
        if (!school) {
          throw new NotFoundException('Polo não encontrado.');
        }

        const courseIds =
          await this.coursesRepository.listActiveCourseIdsBySchool(
            school._id,
            session,
          );
        const subjectIds =
          await this.subjectsRepository.listActiveSubjectIdsByCourses(
            courseIds,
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
          courseIds,
          session,
        );
        await this.coursesRepository.deactivateCoursesBySchool(
          school._id,
          session,
        );
        await this.spacesRepository.deactivateSpacesBySchool(
          school._id,
          session,
        );
        return school;
      });
    } finally {
      await session.endSession();
    }
  }

  async restoreSchool(id: string) {
    const school = await this.schoolsRepository.restoreInactiveSchool(id);
    if (!school) {
      throw new NotFoundException('Polo não encontrado.');
    }
    return school;
  }
}
