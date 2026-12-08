import { NotesRepository } from '../../../src/repositories/notes.repository';
import type { NoteDocument } from '../../../src/models/note.schema';
import { noteAttachment } from '../../storage/fixtures';

describe('NotesRepository: concorrência e sessão dos anexos', () => {
  const note = {
    _id: 'note',
    __v: 7,
    status: 'published',
  } as unknown as NoteDocument;
  let model: { findOneAndUpdate: jest.Mock; deleteOne: jest.Mock };
  let links: { deleteMany: jest.Mock };
  let session: { withTransaction: jest.Mock; endSession: jest.Mock };
  let repository: NotesRepository;
  beforeEach(() => {
    model = {
      findOneAndUpdate: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue(null) }),
      deleteOne: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ deletedCount: 1 }),
      }),
    };
    links = {
      deleteMany: jest
        .fn()
        .mockReturnValue({ exec: jest.fn().mockResolvedValue({}) }),
    };
    session = {
      withTransaction: jest.fn((fn: () => unknown) => Promise.resolve(fn())),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    repository = new NotesRepository(
      model as never,
      {} as never,
      {} as never,
      links as never,
      { startSession: jest.fn().mockResolvedValue(session) } as never,
    );
  });

  it('condiciona adições e remoções à mesma versão e estado, com validação Mongoose', async () => {
    const attachment = noteAttachment();
    await repository.addNoteAttachments(note, [attachment]);
    expect(model.findOneAndUpdate).toHaveBeenLastCalledWith(
      { _id: 'note', __v: 7, status: 'published' },
      { $push: { attachments: { $each: [attachment] } }, $inc: { __v: 1 } },
      { new: true, runValidators: true },
    );
    await repository.removeNoteAttachment(note, attachment.id.toString());
    expect(model.findOneAndUpdate).toHaveBeenLastCalledWith(
      { _id: 'note', __v: 7, status: 'published' },
      {
        $pull: { attachments: { id: attachment.id.toString() } },
        $inc: { __v: 1 },
      },
      { new: true, runValidators: true },
    );
  });

  it('remove note e associações na mesma sessão e fecha-a no fim', async () => {
    await expect(repository.deleteNote(note)).resolves.toBe(true);
    expect(model.deleteOne).toHaveBeenCalledWith(
      { _id: 'note', __v: 7, status: 'published' },
      { session },
    );
    expect(links.deleteMany).toHaveBeenCalledWith(
      { noteId: 'note' },
      { session },
    );
    expect(session.endSession).toHaveBeenCalled();
  });

  it('não remove associações se a versão mudou', async () => {
    model.deleteOne.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ deletedCount: 0 }),
    });
    await expect(repository.deleteNote(note)).resolves.toBe(false);
    expect(links.deleteMany).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });

  it('propaga a falha para withTransaction e fecha a sessão', async () => {
    const error = new Error('Falha na cascata.');
    links.deleteMany.mockReturnValue({
      exec: jest.fn().mockRejectedValue(error),
    });
    await expect(repository.deleteNote(note)).rejects.toBe(error);
    expect(session.endSession).toHaveBeenCalled();
  });
});
