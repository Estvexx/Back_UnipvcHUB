import { randomUUID } from 'node:crypto';
import { createConnection, type Connection, type Model, Types } from 'mongoose';
import { Note, NoteSchema } from '../../../src/models/note.schema';
import {
  RequestNote,
  RequestNoteSchema,
} from '../../../src/models/request-note.schema';
import { NotesRepository } from '../../../src/repositories/notes.repository';
import { noteAttachment } from '../../storage/fixtures';

describe('concorrência dos anexos com MongoDB de teste', () => {
  const dbName = `notes_storage_test_${randomUUID().replace(/-/g, '')}`;
  let connection: Connection;
  let notes: Model<Note>;
  let links: Model<RequestNote>;
  let repository: NotesRepository;
  let disposableDatabase = false;

  beforeAll(async () => {
    const uri = process.env.MONGODB_TEST_URI;
    if (
      !uri ||
      !/^mongodb(?:\+srv)?:\/\/[^/]+\/[a-zA-Z0-9_-]+_test(?:\?|$)/.test(uri)
    ) {
      throw new Error(
        'Define MONGODB_TEST_URI para um replica set de teste separado, com base terminada em _test.',
      );
    }
    connection = createConnection(uri, {
      dbName,
      serverSelectionTimeoutMS: 5000,
    });
    await connection.asPromise();
    if (!connection.db)
      throw new Error('A ligação de teste não está disponível.');
    const hello = await connection.db.admin().command({ hello: 1 });
    if (!hello.setName)
      throw new Error('Os testes exigem um replica set MongoDB.');
    disposableDatabase = true;
    notes = connection.model(Note.name, NoteSchema);
    links = connection.model(RequestNote.name, RequestNoteSchema);
    await notes.init();
    await links.init();
    repository = new NotesRepository(
      notes,
      {} as never,
      {} as never,
      links,
      connection,
    );
  }, 20000);

  beforeEach(async () => {
    await notes.deleteMany({});
    await links.deleteMany({});
  });

  afterAll(async () => {
    if (connection) {
      try {
        if (disposableDatabase && connection.name === dbName)
          await connection.dropDatabase();
      } finally {
        await connection.close();
      }
    }
  });

  function createNote(attachments = [noteAttachment()]) {
    return notes.create({
      authorId: new Types.ObjectId(),
      subjectId: new Types.ObjectId(),
      title: 'Apontamento de teste',
      description: 'Descrição',
      attachments,
    });
  }

  it('só confirma uma adição por snapshot, permitindo revalidar os limites antes de repetir', async () => {
    const snapshot = await createNote();
    const results = await Promise.all([
      repository.addNoteAttachments(snapshot, [noteAttachment()]),
      repository.addNoteAttachments(snapshot, [noteAttachment()]),
    ]);
    expect(results.filter(Boolean)).toHaveLength(1);
    const stored = await notes.findById(snapshot._id);
    expect(stored?.attachments).toHaveLength(2);
    expect(stored?.__v).toBe(1);
  });

  it('remoções concorrentes não conseguem eliminar os dois últimos anexos', async () => {
    const attachments = [noteAttachment(), noteAttachment()];
    const snapshot = await createNote(attachments);
    const results = await Promise.all(
      attachments.map((file) =>
        repository.removeNoteAttachment(snapshot, file.id.toString()),
      ),
    );
    expect(results.filter(Boolean)).toHaveLength(1);
    expect((await notes.findById(snapshot._id))?.attachments).toHaveLength(1);
  });

  it('uma remoção definitiva obsoleta preserva a note e as ligações; a atual remove ambas', async () => {
    const snapshot = await createNote();
    await links.create({
      requestId: new Types.ObjectId(),
      noteId: snapshot._id,
    });
    await repository.addNoteAttachments(snapshot, [noteAttachment()]);
    await expect(repository.deleteNote(snapshot)).resolves.toBe(false);
    expect(await notes.countDocuments()).toBe(1);
    expect(await links.countDocuments()).toBe(1);
    const current = await notes.findById(snapshot._id);
    if (!current) throw new Error('O apontamento de teste desapareceu.');
    await expect(repository.deleteNote(current)).resolves.toBe(true);
    expect(await notes.countDocuments()).toBe(0);
    expect(await links.countDocuments()).toBe(0);
  });
});
