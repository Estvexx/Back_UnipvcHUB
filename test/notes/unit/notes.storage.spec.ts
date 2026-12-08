import {
  BadGatewayException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Types } from 'mongoose';
import { NotesService } from '../../../src/services/notes.service';
import { noteAttachment, uploadedFile } from '../../storage/fixtures';

describe('NotesService: permissões e consistência dos ficheiros', () => {
  const authorId = new Types.ObjectId();
  const payload = { sub: 'autor' };
  const dto = {
    title: 'Apontamento de teste',
    description: 'Descrição',
    subjectId: new Types.ObjectId().toString(),
  };
  let note: ReturnType<typeof makeNote>;
  function makeNote() {
    return {
      _id: new Types.ObjectId(),
      authorId,
      subjectId: new Types.ObjectId(),
      title: dto.title,
      description: dto.description,
      status: 'published',
      attachments: [
        noteAttachment(),
        noteAttachment({ storageKey: 'segunda' }),
      ],
      created_at: new Date(),
      updated_at: new Date(),
      __v: 0,
    };
  }
  let repository: {
    findNoteById: jest.Mock;
    createNote: jest.Mock;
    addNoteAttachments: jest.Mock;
    removeNoteAttachment: jest.Mock;
    deleteNote: jest.Mock;
  };
  let files: {
    uploadNoteFiles: jest.Mock;
    discardNoteFiles: jest.Mock;
    deleteNoteFiles: jest.Mock;
    openNoteFile: jest.Mock;
    createNoteArchive: jest.Mock;
  };
  let users: { getOwnProfile: jest.Mock };
  let subjects: { findSubjectById: jest.Mock };
  let requests: {
    withTransaction: jest.Mock;
    lockActiveNoteRequest: jest.Mock;
    createRequestNote: jest.Mock;
  };
  let service: NotesService;

  beforeEach(() => {
    note = makeNote();
    repository = {
      findNoteById: jest.fn().mockResolvedValue(note),
      createNote: jest.fn().mockResolvedValue(note),
      addNoteAttachments: jest.fn().mockResolvedValue(note),
      removeNoteAttachment: jest.fn().mockResolvedValue(note),
      deleteNote: jest.fn().mockResolvedValue(true),
    };
    files = {
      uploadNoteFiles: jest.fn().mockResolvedValue([note.attachments[0]]),
      discardNoteFiles: jest.fn().mockResolvedValue(undefined),
      deleteNoteFiles: jest.fn().mockResolvedValue(undefined),
      openNoteFile: jest.fn().mockResolvedValue('stream'),
      createNoteArchive: jest.fn().mockResolvedValue('zip'),
    };
    users = { getOwnProfile: jest.fn().mockResolvedValue({ _id: authorId }) };
    subjects = {
      findSubjectById: jest
        .fn()
        .mockResolvedValue({ active: true, courseId: 'curso' }),
    };
    requests = {
      withTransaction: jest.fn((fn: (session: object) => unknown) =>
        Promise.resolve(fn({ id: 'sessao' })),
      ),
      lockActiveNoteRequest: jest.fn().mockResolvedValue({}),
      createRequestNote: jest.fn().mockResolvedValue({}),
    };
    service = new NotesService(
      repository as never,
      users as never,
      files as never,
      { getOrThrow: () => 'api' } as never,
      subjects as never,
      { isCourseActive: jest.fn().mockResolvedValue(true) } as never,
      requests as never,
    );
  });

  it('não envia ficheiros para uma disciplina inativa', async () => {
    subjects.findSubjectById.mockResolvedValue({ active: false });
    await expect(
      service.createNote(payload, dto, [uploadedFile()]),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(files.uploadNoteFiles).not.toHaveBeenCalled();
  });

  it('compensa uma falha de criação sem mascarar o erro de persistência', async () => {
    const error = new Error('Falha MongoDB simulada.');
    repository.createNote.mockRejectedValue(error);
    await expect(
      service.createNote(payload, dto, [uploadedFile()]),
    ).rejects.toBe(error);
    expect(files.discardNoteFiles).toHaveBeenCalledWith(
      [note.attachments[0]],
      `createNote:${authorId.toString()}`,
    );
    expect(files.deleteNoteFiles).not.toHaveBeenCalled();
  });

  it('mantém a sessão e a associação ao pedido, com upload fora da transação', async () => {
    const session = { id: 'sessao' };
    requests.withTransaction.mockImplementation(
      (fn: (session: object) => unknown) => {
        expect(files.uploadNoteFiles).toHaveBeenCalledTimes(1);
        return Promise.resolve(fn(session));
      },
    );
    await service.createNote(payload, { ...dto, requestId: 'pedido' }, [
      uploadedFile(),
    ]);
    expect(repository.createNote).toHaveBeenCalledWith(
      { ...dto, requestId: 'pedido' },
      authorId.toString(),
      [note.attachments[0]],
      session,
    );
    expect(requests.createRequestNote).toHaveBeenCalledWith(
      'pedido',
      note._id.toString(),
      session,
    );
    expect(files.discardNoteFiles).not.toHaveBeenCalled();
  });

  it('não expõe as chaves ou URLs remotos na resposta', async () => {
    const response = await service.createNote(payload, dto, [uploadedFile()]);
    expect(response.attachments[0]).not.toHaveProperty('storageKey');
    expect(response.attachments[0]).not.toHaveProperty('url');
  });

  it.each(['add', 'remove', 'delete'])(
    'nega a terceiros a operação %s antes de contactar o fornecedor',
    async (operation) => {
      users.getOwnProfile.mockResolvedValue({ _id: new Types.ObjectId() });
      const action =
        operation === 'add'
          ? service.addNoteAttachments('note', payload, [uploadedFile()])
          : operation === 'remove'
            ? service.removeNoteAttachment(
                'note',
                note.attachments[0].id.toString(),
                payload,
              )
            : service.deleteNote('note', payload);
      await expect(action).rejects.toBeInstanceOf(ForbiddenException);
      expect(files.uploadNoteFiles).not.toHaveBeenCalled();
      expect(files.deleteNoteFiles).not.toHaveBeenCalled();
    },
  );

  it.each(['falha', 'conflito'])(
    'compensa novos anexos quando a adição tem %s',
    async (mode) => {
      if (mode === 'falha')
        repository.addNoteAttachments.mockRejectedValue(new Error('Falha.'));
      else repository.addNoteAttachments.mockResolvedValue(null);
      await expect(
        service.addNoteAttachments('note', payload, [uploadedFile()]),
      ).rejects.toThrow();
      expect(files.uploadNoteFiles).toHaveBeenCalledWith(
        [uploadedFile()],
        'addNoteAttachments:note',
        note.attachments,
      );
      expect(files.discardNoteFiles).toHaveBeenCalledWith(
        [note.attachments[0]],
        'addNoteAttachments:note',
      );
    },
  );

  it('mantém pelo menos um anexo e não elimina nada num conflito', async () => {
    const attachmentId = note.attachments[0].id.toString();
    repository.removeNoteAttachment.mockResolvedValue(null);
    await expect(
      service.removeNoteAttachment('note', attachmentId, payload),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(files.deleteNoteFiles).not.toHaveBeenCalled();
    note.attachments.splice(1);
    await expect(
      service.removeNoteAttachment('note', attachmentId, payload),
    ).rejects.toThrow('pelo menos um anexo');
  });

  it('remove a referência antes da limpeza e comunica uma falha posterior', async () => {
    files.deleteNoteFiles.mockImplementation(() => {
      expect(repository.removeNoteAttachment).toHaveBeenCalled();
      return Promise.reject(
        new BadGatewayException('A alteração foi guardada; limpeza pendente.'),
      );
    });
    await expect(
      service.removeNoteAttachment(
        'note',
        note.attachments[0].id.toString(),
        payload,
      ),
    ).rejects.toThrow('limpeza pendente');
    expect(files.discardNoteFiles).not.toHaveBeenCalled();
  });

  it('só elimina ficheiros depois de confirmar a remoção transacional da note', async () => {
    repository.deleteNote.mockResolvedValue(false);
    await expect(service.deleteNote('note', payload)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(files.deleteNoteFiles).not.toHaveBeenCalled();
    repository.deleteNote.mockResolvedValue(true);
    await service.deleteNote('note', payload);
    expect(files.deleteNoteFiles).toHaveBeenCalledWith(
      note.attachments,
      'deleteNote:note',
    );
  });

  it('recusa leitura de apontamentos indisponíveis e permite o acesso administrativo', async () => {
    note.status = 'unavailable';
    const attachmentId = note.attachments[0].id.toString();
    await expect(
      service.getNoteAttachmentFile('note', attachmentId, payload),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(files.openNoteFile).not.toHaveBeenCalled();
    const admin = { resource_access: { api: { roles: ['admin'] } } };
    await service.getNoteAttachmentFile('note', attachmentId, admin);
    expect(files.openNoteFile).toHaveBeenCalledWith(
      note.attachments[0],
      undefined,
    );
  });

  it('verifica IDs antes de criar o ZIP e mantém seleção, ordem e cancelamento', async () => {
    const ids = note.attachments.map((file) => file.id.toString());
    await expect(
      service.createNoteDownload('note', payload, [
        ids[0],
        ids[0].toUpperCase(),
      ]),
    ).rejects.toThrow('Não repitas');
    await expect(
      service.createNoteDownload('note', payload, [
        new Types.ObjectId().toString(),
      ]),
    ).rejects.toThrow('Anexo não encontrado');
    await expect(
      service.createNoteDownload('note', payload, []),
    ).rejects.toThrow('Não existem anexos');
    expect(files.createNoteArchive).not.toHaveBeenCalled();
    const signal = new AbortController().signal;
    await service.createNoteDownload('note', payload, [ids[1]], signal);
    expect(files.createNoteArchive).toHaveBeenCalledWith(
      [note.attachments[1]],
      signal,
    );
    await service.createNoteDownload('note', payload);
    expect(files.createNoteArchive).toHaveBeenLastCalledWith(
      note.attachments,
      undefined,
    );
  });
});
