import { NotFoundException } from '@nestjs/common';
import { type Connection, Types } from 'mongoose';
import type { CoursesRepository } from '../../../src/repositories/courses.repository';
import type { NotesRepository } from '../../../src/repositories/notes.repository';
import type { NoteRequestsRepository } from '../../../src/repositories/note-requests.repository';
import type { SchoolsRepository } from '../../../src/repositories/schools.repository';
import type { SubjectsRepository } from '../../../src/repositories/subjects.repository';
import { CoursesService } from '../../../src/services/courses.service';

describe('CoursesService — desativação', () => {
  const course = { _id: new Types.ObjectId(), active: false };
  const subjectIds = [new Types.ObjectId()];
  const courses = { deactivateCourse: jest.fn() };
  const subjects = {
    listActiveSubjectIdsByCourses: jest.fn(),
    deactivateSubjectsByCourses: jest.fn(),
  };
  const notes = { markPublishedNotesUnavailableBySubjects: jest.fn() };
  const requests = { deactivateNoteRequestsBySubjects: jest.fn() };
  const session = {
    withTransaction: jest.fn(),
    endSession: jest.fn(),
  };
  const connection = { startSession: jest.fn() };
  const service = new CoursesService(
    courses as unknown as CoursesRepository,
    {} as SchoolsRepository,
    subjects as unknown as SubjectsRepository,
    notes as unknown as NotesRepository,
    requests as unknown as NoteRequestsRepository,
    connection as unknown as Connection,
  );
  const id = course._id.toString();

  beforeEach(() => {
    jest.resetAllMocks();
    connection.startSession.mockResolvedValue(session);
    session.withTransaction.mockImplementation((operation) => operation());
    courses.deactivateCourse.mockResolvedValue(course);
    subjects.listActiveSubjectIdsByCourses.mockResolvedValue(subjectIds);
  });

  it('coordena a cascata sequencialmente com a mesma sessão', async () => {
    const steps: string[] = [];
    courses.deactivateCourse.mockImplementation(async () => {
      steps.push('curso');
      return course;
    });
    subjects.listActiveSubjectIdsByCourses.mockImplementation(async () => {
      steps.push('listar disciplinas');
      return subjectIds;
    });
    notes.markPublishedNotesUnavailableBySubjects.mockImplementation(
      async () => {
        steps.push('apontamentos');
      },
    );
    requests.deactivateNoteRequestsBySubjects.mockImplementation(async () => {
      steps.push('pedidos');
    });
    subjects.deactivateSubjectsByCourses.mockImplementation(async () => {
      steps.push('disciplinas');
    });

    await expect(service.deactivateCourse(id)).resolves.toEqual(course);
    expect(steps).toEqual([
      'curso',
      'listar disciplinas',
      'apontamentos',
      'pedidos',
      'disciplinas',
    ]);
    expect(courses.deactivateCourse).toHaveBeenCalledWith(id, session);
    expect(subjects.listActiveSubjectIdsByCourses).toHaveBeenCalledWith(
      [course._id],
      session,
    );
    expect(notes.markPublishedNotesUnavailableBySubjects).toHaveBeenCalledWith(
      subjectIds,
      session,
    );
    expect(requests.deactivateNoteRequestsBySubjects).toHaveBeenCalledWith(
      subjectIds,
      session,
    );
    expect(subjects.deactivateSubjectsByCourses).toHaveBeenCalledWith(
      [course._id],
      session,
    );
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('devolve 404 sem executar a cascata se o curso não estiver ativo ou não existir', async () => {
    courses.deactivateCourse.mockResolvedValue(null);
    await expect(service.deactivateCourse(id)).rejects.toThrow(
      new NotFoundException('Curso não encontrado.'),
    );
    expect(subjects.listActiveSubjectIdsByCourses).not.toHaveBeenCalled();
    expect(
      notes.markPublishedNotesUnavailableBySubjects,
    ).not.toHaveBeenCalled();
    expect(requests.deactivateNoteRequestsBySubjects).not.toHaveBeenCalled();
    expect(subjects.deactivateSubjectsByCourses).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('propaga a falha para a transação e fecha a sessão sem continuar a cascata', async () => {
    const error = new Error('falha simulada');
    requests.deactivateNoteRequestsBySubjects.mockRejectedValue(error);
    await expect(service.deactivateCourse(id)).rejects.toBe(error);
    expect(subjects.deactivateSubjectsByCourses).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('desativa um curso sem disciplinas ativas', async () => {
    subjects.listActiveSubjectIdsByCourses.mockResolvedValue([]);
    await expect(service.deactivateCourse(id)).resolves.toEqual(course);
    expect(notes.markPublishedNotesUnavailableBySubjects).toHaveBeenCalledWith(
      [],
      session,
    );
    expect(requests.deactivateNoteRequestsBySubjects).toHaveBeenCalledWith(
      [],
      session,
    );
    expect(subjects.deactivateSubjectsByCourses).toHaveBeenCalledWith(
      [course._id],
      session,
    );
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
