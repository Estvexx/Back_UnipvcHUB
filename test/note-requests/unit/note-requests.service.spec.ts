import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { NoteRequestsService } from '../../../src/services/note-requests.service';
import type { CreateNoteRequestDto } from '../../../src/dto/note-requests/create-note-request.dto';

describe('NoteRequestsService', () => {
  const subjectId = '507f1f77bcf86cd799439011';
  const authorId = '507f1f77bcf86cd799439012';
  const noteId = '507f1f77bcf86cd799439013';
  const requestId = '507f1f77bcf86cd799439014';
  const request = {
    _id: requestId,
    authorId,
    subjectId,
    title: 'Programação',
    description: 'Resumo',
    active: true,
  };
  const note = { _id: noteId, authorId, subjectId, status: 'published' };
  const requests = {
    findActiveNoteRequestById: jest.fn(),
    createNoteRequest: jest.fn(),
    updateActiveNoteRequest: jest.fn(),
    deactivateNoteRequest: jest.fn(),
    withTransaction: jest.fn(),
    lockActiveNoteRequest: jest.fn(),
    createRequestNote: jest.fn(),
    removeRequestNote: jest.fn(),
  };
  const notes = { findNoteById: jest.fn(), lockPublishedNote: jest.fn() };
  const subjects = { findSubjectById: jest.fn() };
  const courses = { isCourseActive: jest.fn() };
  const users = { getOwnProfile: jest.fn() };
  const config = { getOrThrow: jest.fn().mockReturnValue('client') };
  let service: NoteRequestsService;

  beforeEach(() => {
    jest.clearAllMocks();
    requests.findActiveNoteRequestById.mockResolvedValue(request);
    requests.createNoteRequest.mockResolvedValue(request);
    requests.lockActiveNoteRequest.mockResolvedValue(request);
    requests.withTransaction.mockImplementation(
      async (fn: (session: object) => Promise<unknown>) => fn({}),
    );
    notes.findNoteById.mockResolvedValue(note);
    notes.lockPublishedNote.mockResolvedValue(note);
    subjects.findSubjectById.mockResolvedValue({
      active: true,
      courseId: 'course',
    });
    courses.isCourseActive.mockResolvedValue(true);
    users.getOwnProfile.mockResolvedValue({ _id: authorId });
    service = new NoteRequestsService(
      requests as never,
      notes as never,
      subjects as never,
      courses as never,
      users as never,
      {} as never,
      config as never,
    );
  });

  it('cria pedido sem expor o autor', async () => {
    const dto = {
      subjectId,
      title: 'Programação',
      description: 'Resumo',
    } as CreateNoteRequestDto;
    const result = await service.createNoteRequest({}, dto);
    expect(requests.createNoteRequest).toHaveBeenCalledWith(dto, authorId);
    expect(result).not.toHaveProperty('authorId');
  });

  it('impede edição por outro utilizador', async () => {
    users.getOwnProfile.mockResolvedValue({ _id: 'outro' });
    await expect(
      service.updateNoteRequest(requestId, {}, { title: 'Outro título' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('não associa notes de disciplina diferente', async () => {
    notes.findNoteById.mockResolvedValue({ ...note, subjectId: 'outra' });
    await expect(
      service.associateRequestNote(requestId, noteId, {}),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(requests.createRequestNote).not.toHaveBeenCalled();
  });

  it('não permite associar apontamentos de outra pessoa', async () => {
    users.getOwnProfile.mockResolvedValue({ _id: 'outro' });
    await expect(
      service.associateRequestNote(requestId, noteId, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('associa numa transação e traduz duplicados em conflito', async () => {
    requests.createRequestNote.mockRejectedValue({ code: 11000 });
    await expect(
      service.associateRequestNote(requestId, noteId, {}),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(requests.withTransaction).toHaveBeenCalled();
  });

  it('não aceita pedidos ou notes indisponíveis', async () => {
    requests.findActiveNoteRequestById.mockResolvedValue(null);
    await expect(
      service.associateRequestNote(requestId, noteId, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
    requests.findActiveNoteRequestById.mockResolvedValue(request);
    notes.findNoteById.mockResolvedValue({ ...note, status: 'unavailable' });
    await expect(
      service.associateRequestNote(requestId, noteId, {}),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('apenas o autor da note pode retirar a associação', async () => {
    users.getOwnProfile.mockResolvedValue({ _id: 'outro' });
    await expect(
      service.removeRequestNote(requestId, noteId, {}),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(requests.removeRequestNote).not.toHaveBeenCalled();
  });
});
