import { BadRequestException, NotFoundException } from '@nestjs/common';
import type { Connection } from 'mongoose';
import { ListSchoolsQueryDto } from '../../../src/dto/schools/list-schools-query.dto';
import type { CoursesRepository } from '../../../src/repositories/courses.repository';
import type { SubjectsRepository } from '../../../src/repositories/subjects.repository';
import type { NotesRepository } from '../../../src/repositories/notes.repository';
import type { NoteRequestsRepository } from '../../../src/repositories/note-requests.repository';
import type { SpacesRepository } from '../../../src/repositories/spaces.repository';
import type { SchoolsRepository } from '../../../src/repositories/schools.repository';
import { SchoolsService } from '../../../src/services/schools.service';

describe('SchoolsService', () => {
  const id = '507f1f77bcf86cd799439011';
  const school = { _id: id, name: 'Polo', code: 'PO', active: true };
  const repository = {
    createSchool: jest.fn(),
    listSchools: jest.fn(),
    findActiveSchoolById: jest.fn(),
    updateActiveSchool: jest.fn(),
    deactivateSchool: jest.fn(),
    restoreInactiveSchool: jest.fn(),
  };
  const courses = {
    listActiveCourseIdsBySchool: jest.fn(),
    deactivateCoursesBySchool: jest.fn(),
  };
  const subjects = {
    listActiveSubjectIdsByCourses: jest.fn(),
    deactivateSubjectsByCourses: jest.fn(),
  };
  const notes = { markPublishedNotesUnavailableBySubjects: jest.fn() };
  const requests = { deactivateNoteRequestsBySubjects: jest.fn() };
  const spaces = { deactivateSpacesBySchool: jest.fn() };
  const session = {
    withTransaction: jest.fn(),
    endSession: jest.fn(),
  };
  const connection = { startSession: jest.fn() };
  const service = new SchoolsService(
    repository as unknown as SchoolsRepository,
    courses as unknown as CoursesRepository,
    subjects as unknown as SubjectsRepository,
    notes as unknown as NotesRepository,
    requests as unknown as NoteRequestsRepository,
    spaces as unknown as SpacesRepository,
    connection as unknown as Connection,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    connection.startSession.mockResolvedValue(session);
    session.withTransaction.mockImplementation((operation) => operation());
    courses.listActiveCourseIdsBySchool.mockResolvedValue(['course-id']);
    subjects.listActiveSubjectIdsByCourses.mockResolvedValue(['subject-id']);
  });

  it('delega a criação do polo', async () => {
    const dto = { name: 'Polo', code: 'PO' };
    repository.createSchool.mockResolvedValue(school);
    await expect(service.createSchool(dto)).resolves.toEqual(school);
    expect(repository.createSchool).toHaveBeenCalledWith(dto);
  });

  it.each([false, true])(
    'constrói a paginação (inclui inativos: %s)',
    async (includeInactive) => {
      const query = Object.assign(new ListSchoolsQueryDto(), {
        page: 2,
        limit: 3,
      });
      repository.listSchools.mockResolvedValue({ data: [school], total: 7 });
      await expect(
        service.listSchools(query, includeInactive),
      ).resolves.toEqual({
        data: [school],
        meta: { page: 2, limit: 3, total: 7, totalPages: 3 },
      });
      expect(repository.listSchools).toHaveBeenCalledWith(
        query,
        includeInactive,
      );
    },
  );

  it('rejeita uma atualização vazia sem consultar o repositório', async () => {
    await expect(service.updateSchool(id, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.updateActiveSchool).not.toHaveBeenCalled();
  });

  it.each([
    ['findSchoolById', 'findActiveSchoolById', [id]],
    ['updateSchool', 'updateActiveSchool', [id, { name: 'Polo novo' }]],
    ['deactivateSchool', 'deactivateSchool', [id]],
    ['restoreSchool', 'restoreInactiveSchool', [id]],
  ] as const)(
    '%s devolve o polo ou 404',
    async (method, repositoryMethod, args) => {
      const call = () =>
        (service[method] as (...values: any[]) => Promise<unknown>)(...args);
      repository[repositoryMethod]
        .mockResolvedValueOnce(school)
        .mockResolvedValueOnce(null);
      await expect(call()).resolves.toEqual(school);
      expect(repository[repositoryMethod]).toHaveBeenCalledWith(
        ...args,
        ...(method === 'deactivateSchool' ? [session] : []),
      );
      if (method === 'deactivateSchool') {
        expect(courses.listActiveCourseIdsBySchool).toHaveBeenCalledWith(
          school._id,
          session,
        );
        expect(subjects.listActiveSubjectIdsByCourses).toHaveBeenCalledWith(
          ['course-id'],
          session,
        );
        expect(
          notes.markPublishedNotesUnavailableBySubjects,
        ).toHaveBeenCalledWith(['subject-id'], session);
        expect(requests.deactivateNoteRequestsBySubjects).toHaveBeenCalledWith(
          ['subject-id'],
          session,
        );
        expect(subjects.deactivateSubjectsByCourses).toHaveBeenCalledWith(
          ['course-id'],
          session,
        );
        expect(courses.deactivateCoursesBySchool).toHaveBeenCalledWith(
          school._id,
          session,
        );
        expect(spaces.deactivateSpacesBySchool).toHaveBeenCalledWith(
          school._id,
          session,
        );
      }
      await expect(call()).rejects.toBeInstanceOf(NotFoundException);
      if (method === 'deactivateSchool') {
        expect(courses.listActiveCourseIdsBySchool).toHaveBeenCalledTimes(1);
        expect(session.endSession).toHaveBeenCalledTimes(2);
      }
    },
  );
});
