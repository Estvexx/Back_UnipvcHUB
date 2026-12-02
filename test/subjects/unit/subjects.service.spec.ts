import { NotFoundException } from '@nestjs/common';
import { type Connection, Types } from 'mongoose';
import type { CoursesRepository } from '../../../src/repositories/courses.repository';
import type { NotesRepository } from '../../../src/repositories/notes.repository';
import type { NoteRequestsRepository } from '../../../src/repositories/note-requests.repository';
import type { SchoolsRepository } from '../../../src/repositories/schools.repository';
import type { SubjectsRepository } from '../../../src/repositories/subjects.repository';
import { SubjectsService } from '../../../src/services/subjects.service';

describe('SubjectsService — desativação', () => {
  const subject = { _id: new Types.ObjectId(), active: false };
  const id = subject._id.toString();
  const subjects = { deactivateSubject: jest.fn() };
  const notes = { markPublishedNotesUnavailableBySubjects: jest.fn() };
  const requests = { deactivateNoteRequestsBySubjects: jest.fn() };
  const session = {
    withTransaction: jest.fn(),
    endSession: jest.fn(),
  };
  const connection = { startSession: jest.fn() };
  const service = new SubjectsService(
    subjects as unknown as SubjectsRepository,
    {} as CoursesRepository,
    {} as SchoolsRepository,
    notes as unknown as NotesRepository,
    requests as unknown as NoteRequestsRepository,
    connection as unknown as Connection,
  );

  beforeEach(() => {
    jest.resetAllMocks();
    connection.startSession.mockResolvedValue(session);
    session.withTransaction.mockImplementation((operation) => operation());
    subjects.deactivateSubject.mockResolvedValue(subject);
  });

  it('coordena a cascata sequencialmente com a mesma sessão', async () => {
    const steps: string[] = [];
    subjects.deactivateSubject.mockImplementation(async () => {
      steps.push('disciplina');
      return subject;
    });
    notes.markPublishedNotesUnavailableBySubjects.mockImplementation(
      async () => {
        steps.push('apontamentos');
      },
    );
    requests.deactivateNoteRequestsBySubjects.mockImplementation(async () => {
      steps.push('pedidos');
    });

    await expect(service.deactivateSubject(id)).resolves.toEqual(subject);
    expect(steps).toEqual(['disciplina', 'apontamentos', 'pedidos']);
    expect(subjects.deactivateSubject).toHaveBeenCalledWith(id, session);
    expect(notes.markPublishedNotesUnavailableBySubjects).toHaveBeenCalledWith(
      [subject._id],
      session,
    );
    expect(requests.deactivateNoteRequestsBySubjects).toHaveBeenCalledWith(
      [subject._id],
      session,
    );
    expect(session.withTransaction).toHaveBeenCalledTimes(1);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('devolve 404 sem executar a cascata se a disciplina não existir ou estiver inativa', async () => {
    subjects.deactivateSubject.mockResolvedValue(null);
    await expect(service.deactivateSubject(id)).rejects.toThrow(
      new NotFoundException('Disciplina não encontrada.'),
    );
    expect(
      notes.markPublishedNotesUnavailableBySubjects,
    ).not.toHaveBeenCalled();
    expect(requests.deactivateNoteRequestsBySubjects).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('propaga a falha dos apontamentos sem desativar pedidos e fecha a sessão', async () => {
    const error = new Error('falha simulada');
    notes.markPublishedNotesUnavailableBySubjects.mockRejectedValue(error);
    await expect(service.deactivateSubject(id)).rejects.toBe(error);
    expect(requests.deactivateNoteRequestsBySubjects).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });

  it('propaga a falha dos pedidos para a transação e fecha a sessão', async () => {
    const error = new Error('falha simulada');
    requests.deactivateNoteRequestsBySubjects.mockRejectedValue(error);
    await expect(service.deactivateSubject(id)).rejects.toBe(error);
    expect(session.endSession).toHaveBeenCalledTimes(1);
  });
});
