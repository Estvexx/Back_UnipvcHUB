import { randomUUID } from 'node:crypto';
import { createConnection, type Connection, type Model, Types } from 'mongoose';
import { ListSchoolsQueryDto } from '../../../src/dto/schools/list-schools-query.dto';
import { Course, CourseSchema } from '../../../src/models/course.schema';
import { Note, NoteSchema } from '../../../src/models/note.schema';
import {
  NoteRequest,
  NoteRequestSchema,
} from '../../../src/models/note-request.schema';
import {
  RequestNote,
  RequestNoteSchema,
} from '../../../src/models/request-note.schema';
import { School, SchoolSchema } from '../../../src/models/school.schema';
import { Space, SpaceSchema } from '../../../src/models/space.schema';
import { Subject, SubjectSchema } from '../../../src/models/subject.schema';
import { SchoolsRepository } from '../../../src/repositories/schools.repository';
import { SpacesRepository } from '../../../src/repositories/spaces.repository';
import { CoursesRepository } from '../../../src/repositories/courses.repository';
import { SubjectsRepository } from '../../../src/repositories/subjects.repository';
import { NotesRepository } from '../../../src/repositories/notes.repository';
import { NoteRequestsRepository } from '../../../src/repositories/note-requests.repository';
import { SchoolsService } from '../../../src/services/schools.service';
import { CoursesService } from '../../../src/services/courses.service';
import { SubjectsService } from '../../../src/services/subjects.service';

describe('SchoolsRepository com MongoDB real', () => {
  let connection: Connection;
  let schools: Model<School>;
  let courses: Model<Course>;
  let subjects: Model<Subject>;
  let spaces: Model<Space>;
  let notes: Model<Note>;
  let noteRequests: Model<NoteRequest>;
  let requestNotes: Model<RequestNote>;
  let repository: SchoolsRepository;
  let service: SchoolsService;
  let coursesService: CoursesService;
  let subjectsService: SubjectsService;
  let disposableDatabase = false;

  beforeAll(async () => {
    const uri = process.env.MONGODB_TEST_URI;
    if (!uri)
      throw new Error('Define MONGODB_TEST_URI para um MongoDB de teste.');
    const match = uri.match(/^mongodb(?:\+srv)?:\/\/[^/]+\/([^?]+)(?:\?|$)/);
    if (!match || !/^[a-zA-Z0-9_-]+_test$/.test(match[1])) {
      throw new Error(
        'MONGODB_TEST_URI deve indicar uma base cujo nome termine em _test.',
      );
    }
    // A base de dados é única por execução e nunca coincide com a da URI.
    const dbName = `schools_test_${randomUUID().replace(/-/g, '')}`;
    connection = createConnection(uri, {
      dbName,
      serverSelectionTimeoutMS: 5000,
    });
    await connection.asPromise();
    const hello = await connection.db!.admin().command({ hello: 1 });
    if (!hello.setName)
      throw new Error('Os testes exigem um replica set MongoDB.');
    disposableDatabase = true;
    schools = connection.model(School.name, SchoolSchema);
    courses = connection.model(Course.name, CourseSchema);
    subjects = connection.model(Subject.name, SubjectSchema);
    spaces = connection.model(Space.name, SpaceSchema);
    notes = connection.model(Note.name, NoteSchema);
    noteRequests = connection.model(NoteRequest.name, NoteRequestSchema);
    requestNotes = connection.model(RequestNote.name, RequestNoteSchema);
    repository = new SchoolsRepository(schools);
    const coursesRepository = new CoursesRepository(courses);
    const subjectsRepository = new SubjectsRepository(subjects);
    const notesRepository = new NotesRepository(
      notes,
      subjectsRepository,
      coursesRepository,
      requestNotes,
      connection,
    );
    const noteRequestsRepository = new NoteRequestsRepository(
      noteRequests,
      requestNotes,
      connection,
      coursesRepository,
      subjectsRepository,
    );
    service = new SchoolsService(
      repository,
      coursesRepository,
      subjectsRepository,
      notesRepository,
      noteRequestsRepository,
      new SpacesRepository(spaces),
      connection,
    );
    coursesService = new CoursesService(
      coursesRepository,
      repository,
      subjectsRepository,
      notesRepository,
      noteRequestsRepository,
      connection,
    );
    subjectsService = new SubjectsService(
      subjectsRepository,
      coursesRepository,
      repository,
      notesRepository,
      noteRequestsRepository,
      connection,
    );
    // As coleções e índices são criados antes da transação.
    await Promise.all(
      [
        schools,
        courses,
        subjects,
        spaces,
        notes,
        noteRequests,
        requestNotes,
      ].map((model) => model.init()),
    );
  }, 20000);

  beforeEach(async () => {
    await Promise.all(
      [
        schools,
        courses,
        subjects,
        spaces,
        notes,
        noteRequests,
        requestNotes,
      ].map((model) => model.deleteMany({}).exec()),
    );
  });

  afterAll(async () => {
    if (connection) {
      try {
        if (
          disposableDatabase &&
          /^schools_test_[a-f0-9]{32}$/.test(connection.name)
        ) {
          await connection.dropDatabase();
        }
      } finally {
        await connection.close();
      }
    }
  });

  it('preserva a unicidade e as condições independentes dos espaços de um polo', async () => {
    const schoolId = new Types.ObjectId();
    const space = await spaces.create({
      name: 'Sala A',
      schoolId,
      type: 'study_room',
    });
    const repository = new SpacesRepository(spaces);
    const id = space.id as string;
    await Promise.all([
      repository.updateSpaceConditions(id, { occupancy: 0 }),
      repository.updateSpaceConditions(id, { noise: 'medium' }),
    ]);
    const before = await repository.findActiveSpaceById(id);
    expect(before).toMatchObject({ occupancy: 0, noise: 'medium' });
    const after = await repository.updateSpaceConditions(id, { noise: 'high' });
    expect(after?.reportedAt?.occupancy).toBeInstanceOf(Date);
    expect(after?.reportedAt?.occupancy).toEqual(before?.reportedAt?.occupancy);
    await repository.deactivateSpace(id);
    await expect(
      repository.updateSpaceConditions(id, { status: 'open' }),
    ).resolves.toBeNull();
    await expect(
      spaces.create({ name: 'SALA A', schoolId, type: 'library' }),
    ).rejects.toMatchObject({ code: 11000 });
    const restored = await connection.transaction((session) =>
      repository.restoreSpace(id, session),
    );
    expect(restored?.active).toBe(true);
    expect(restored?.occupancy).toBeUndefined();
    expect(restored?.reportedAt?.noise).toBeUndefined();
  });

  it('aplica o índice único de nomes ignorando maiúsculas e acentos, também em concorrência', async () => {
    const results = await Promise.allSettled([
      schools.create({ name: 'Gestão', code: 'GES' }),
      schools.create({ name: 'GESTAO', code: 'GTA' }),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    const rejected = results.find((result) => result.status === 'rejected');
    expect(rejected).toMatchObject({ reason: { code: 11000 } });
    expect(await schools.countDocuments()).toBe(1);
  });

  it('filtra, ordena e pagina polos e verifica a existência de ativos', async () => {
    await schools.create([
      { name: 'Alfa', code: 'AL' },
      { name: 'Beta', code: 'BE' },
      { name: 'Gama', code: 'GA', active: false },
    ]);
    const query = Object.assign(new ListSchoolsQueryDto(), {
      page: 2,
      limit: 1,
    });
    const active = await repository.listSchools(query, false);
    expect(active.total).toBe(2);
    expect(active.data.map((item) => item.name)).toEqual(['Beta']);
    expect((await repository.listSchools(query, true)).total).toBe(3);
    expect(await repository.isSchoolActive(active.data[0]._id.toString())).toBe(
      true,
    );
    expect(
      await repository.isSchoolActive(new Types.ObjectId().toString()),
    ).toBe(false);
  });

  async function createCascadeFixture() {
    const school = await schools.create({ name: 'Polo', code: 'PO' });
    const courseId = new Types.ObjectId();
    const subjectId = new Types.ObjectId();
    const spaceId = new Types.ObjectId();
    const noteId = new Types.ObjectId();
    const requestId = new Types.ObjectId();
    await courses.collection.insertOne({
      _id: courseId,
      schoolId: school._id,
      active: true,
    } as never);
    await subjects.collection.insertOne({
      _id: subjectId,
      courseId,
      active: true,
    } as never);
    await spaces.collection.insertOne({
      _id: spaceId,
      schoolId: school._id,
      active: true,
    } as never);
    await notes.collection.insertOne({
      _id: noteId,
      subjectId,
      status: 'published',
    } as never);
    await noteRequests.collection.insertOne({
      _id: requestId,
      subjectId,
      active: true,
    } as never);
    return { school, courseId, subjectId, spaceId, noteId, requestId };
  }

  it('desativa dependentes e restaura apenas o polo', async () => {
    const { school, courseId, subjectId, spaceId, noteId, requestId } =
      await createCascadeFixture();
    await service.deactivateSchool(school._id.toString());
    expect((await schools.findById(school._id))?.active).toBe(false);
    expect((await courses.findById(courseId))?.active).toBe(false);
    expect((await subjects.findById(subjectId))?.active).toBe(false);
    expect((await spaces.findById(spaceId))?.active).toBe(false);
    expect((await notes.findById(noteId))?.status).toBe('unavailable');
    expect((await noteRequests.findById(requestId))?.active).toBe(false);
    await repository.restoreInactiveSchool(school._id.toString());
    expect((await schools.findById(school._id))?.active).toBe(true);
    expect((await courses.findById(courseId))?.active).toBe(false);
    expect((await subjects.findById(subjectId))?.active).toBe(false);
    expect((await spaces.findById(spaceId))?.active).toBe(false);
    expect((await notes.findById(noteId))?.status).toBe('unavailable');
    expect((await noteRequests.findById(requestId))?.active).toBe(false);
  });

  it('reverte a desativação quando ocorre uma falha durante a transação', async () => {
    const { school, courseId, subjectId, spaceId, noteId, requestId } =
      await createCascadeFixture();
    const failure = jest
      .spyOn(subjects, 'updateMany')
      .mockImplementationOnce(() => {
        throw new Error('falha simulada');
      });
    try {
      await expect(
        service.deactivateSchool(school._id.toString()),
      ).rejects.toThrow('falha simulada');
    } finally {
      failure.mockRestore();
    }
    expect((await schools.findById(school._id))?.active).toBe(true);
    expect((await courses.findById(courseId))?.active).toBe(true);
    expect((await subjects.findById(subjectId))?.active).toBe(true);
    expect((await spaces.findById(spaceId))?.active).toBe(true);
    expect((await notes.findById(noteId))?.status).toBe('published');
    expect((await noteRequests.findById(requestId))?.active).toBe(true);
  });

  it('desativa apenas os dependentes ativos do curso e restaura apenas o curso', async () => {
    const { school, courseId, subjectId, spaceId, noteId, requestId } =
      await createCascadeFixture();
    const otherCourseId = new Types.ObjectId();
    const inactiveSubjectId = new Types.ObjectId();
    const otherSubjectId = new Types.ObjectId();
    await subjects.collection.insertMany([
      { _id: inactiveSubjectId, courseId, active: false },
      { _id: otherSubjectId, courseId: otherCourseId, active: true },
    ] as never[]);
    const untouchedNotes = await notes.collection.insertMany([
      { subjectId, status: 'pending' },
      { subjectId: inactiveSubjectId, status: 'published' },
      { subjectId: otherSubjectId, status: 'published' },
    ] as never[]);
    const otherRequest = await noteRequests.collection.insertOne({
      subjectId: otherSubjectId,
      active: true,
    } as never);

    await coursesService.deactivateCourse(courseId.toString());
    expect((await courses.findById(courseId))?.active).toBe(false);
    expect((await subjects.findById(subjectId))?.active).toBe(false);
    expect((await notes.findById(noteId))?.status).toBe('unavailable');
    expect((await noteRequests.findById(requestId))?.active).toBe(false);
    expect((await schools.findById(school._id))?.active).toBe(true);
    expect((await spaces.findById(spaceId))?.active).toBe(true);
    expect((await subjects.findById(otherSubjectId))?.active).toBe(true);
    expect((await subjects.findById(inactiveSubjectId))?.active).toBe(false);
    for (const [index, status] of [
      'pending',
      'published',
      'published',
    ].entries()) {
      expect(
        (await notes.findById(untouchedNotes.insertedIds[index]))?.status,
      ).toBe(status);
    }
    expect((await noteRequests.findById(otherRequest.insertedId))?.active).toBe(
      true,
    );

    await coursesService.restoreCourse(courseId.toString());
    expect((await courses.findById(courseId))?.active).toBe(true);
    expect((await subjects.findById(subjectId))?.active).toBe(false);
    expect((await notes.findById(noteId))?.status).toBe('unavailable');
    expect((await noteRequests.findById(requestId))?.active).toBe(false);
  });

  it('reverte toda a cascata do curso se falhar a desativação das disciplinas', async () => {
    const { courseId, subjectId, noteId, requestId } =
      await createCascadeFixture();
    const failure = jest
      .spyOn(subjects, 'updateMany')
      .mockImplementationOnce(() => {
        throw new Error('falha simulada');
      });
    try {
      await expect(
        coursesService.deactivateCourse(courseId.toString()),
      ).rejects.toThrow('falha simulada');
    } finally {
      failure.mockRestore();
    }
    expect((await courses.findById(courseId))?.active).toBe(true);
    expect((await subjects.findById(subjectId))?.active).toBe(true);
    expect((await notes.findById(noteId))?.status).toBe('published');
    expect((await noteRequests.findById(requestId))?.active).toBe(true);
  });

  it('desativa os dependentes da disciplina e restaura apenas a disciplina', async () => {
    const { school, courseId, subjectId, spaceId, noteId, requestId } =
      await createCascadeFixture();
    const otherSubjectId = new Types.ObjectId();
    await subjects.collection.insertOne({
      _id: otherSubjectId,
      courseId,
      active: true,
    } as never);
    const draftNote = await notes.collection.insertOne({
      subjectId,
      status: 'draft',
    } as never);
    const otherNote = await notes.collection.insertOne({
      subjectId: otherSubjectId,
      status: 'published',
    } as never);
    const otherRequest = await noteRequests.collection.insertOne({
      subjectId: otherSubjectId,
      active: true,
    } as never);

    await subjectsService.deactivateSubject(subjectId.toString());
    expect((await subjects.findById(subjectId))?.active).toBe(false);
    expect((await notes.findById(noteId))?.status).toBe('unavailable');
    expect((await noteRequests.findById(requestId))?.active).toBe(false);
    expect((await schools.findById(school._id))?.active).toBe(true);
    expect((await courses.findById(courseId))?.active).toBe(true);
    expect((await spaces.findById(spaceId))?.active).toBe(true);
    expect((await subjects.findById(otherSubjectId))?.active).toBe(true);
    expect((await notes.findById(draftNote.insertedId))?.status).toBe('draft');
    expect((await notes.findById(otherNote.insertedId))?.status).toBe(
      'published',
    );
    expect((await noteRequests.findById(otherRequest.insertedId))?.active).toBe(
      true,
    );

    await subjectsService.restoreSubject(subjectId.toString());
    expect((await subjects.findById(subjectId))?.active).toBe(true);
    expect((await notes.findById(noteId))?.status).toBe('unavailable');
    expect((await noteRequests.findById(requestId))?.active).toBe(false);
  });

  it('reverte a disciplina e os apontamentos se falhar a desativação dos pedidos', async () => {
    const { subjectId, noteId, requestId } = await createCascadeFixture();
    const failure = jest
      .spyOn(noteRequests, 'updateMany')
      .mockImplementationOnce(() => {
        throw new Error('falha simulada');
      });
    try {
      await expect(
        subjectsService.deactivateSubject(subjectId.toString()),
      ).rejects.toThrow('falha simulada');
    } finally {
      failure.mockRestore();
    }
    expect((await subjects.findById(subjectId))?.active).toBe(true);
    expect((await notes.findById(noteId))?.status).toBe('published');
    expect((await noteRequests.findById(requestId))?.active).toBe(true);
  });

  it('impede associações duplicadas em concorrência', async () => {
    const requestId = new Types.ObjectId();
    const noteId = new Types.ObjectId();
    const results = await Promise.allSettled([
      requestNotes.create({ requestId, noteId }),
      requestNotes.create({ requestId, noteId }),
    ]);
    expect(
      results.filter((result) => result.status === 'fulfilled'),
    ).toHaveLength(1);
    expect(
      results.find((result) => result.status === 'rejected'),
    ).toMatchObject({ reason: { code: 11000 } });
  });
});
