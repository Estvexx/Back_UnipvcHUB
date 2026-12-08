import { NotFoundException } from '@nestjs/common';
import { NotesService } from '../../../src/services/notes.service';
import type { CreateNoteDto } from '../../../src/dto/notes/create-note.dto';

describe('criação de note para um pedido', () => {
  it('remove os ficheiros e não cria a note quando o pedido é inválido', async () => {
    const notes = { createNote: jest.fn() };
    const users = {
      getOwnProfile: jest.fn().mockResolvedValue({ _id: 'autor' }),
    };
    const files = {
      uploadNoteFiles: jest.fn().mockResolvedValue([{ storageKey: 'ficheiro' }]),
      discardNoteFiles: jest.fn().mockResolvedValue(undefined),
    };
    const config = { getOrThrow: jest.fn().mockReturnValue('client') };
    const subjects = {
      findSubjectById: jest
        .fn()
        .mockResolvedValue({ active: true, courseId: 'curso' }),
    };
    const courses = { isCourseActive: jest.fn().mockResolvedValue(true) };
    const requests = {
      withTransaction: jest
        .fn()
        .mockImplementation(async (fn: (session: object) => Promise<unknown>) =>
          fn({}),
        ),
      lockActiveNoteRequest: jest.fn().mockResolvedValue(null),
    };
    const service = new NotesService(
      notes as never,
      users as never,
      files as never,
      config as never,
      subjects as never,
      courses as never,
      requests as never,
    );
    const dto = {
      subjectId: 'disciplina',
      requestId: 'pedido',
    } as CreateNoteDto;
    await expect(service.createNote({}, dto, [])).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(notes.createNote).not.toHaveBeenCalled();
    expect(files.discardNoteFiles).toHaveBeenCalledWith(
      [{ storageKey: 'ficheiro' }], 'createNote:autor',
    );
  });
});
