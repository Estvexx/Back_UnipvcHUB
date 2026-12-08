import type { Server } from 'node:http';
import { Readable } from 'node:stream';
import {
  BadGatewayException,
  ForbiddenException,
  type INestApplication,
  NotFoundException,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import { Types } from 'mongoose';
import request from 'supertest';
import { AuthenticationGuard } from '../../../src/auth/guards/authentication.guard';
import { RolesGuard } from '../../../src/auth/guards/roles.guard';
import { ProfileGuard } from '../../../src/auth/guards/profile.guard';
import { TokenVerifierService } from '../../../src/auth/token-verifier.service';
import { NotesController } from '../../../src/controllers/notes.controller';
import { MarketplaceController } from '../../../src/controllers/marketplace.controller';
import { NoteFilesInterceptor } from '../../../src/common/interceptors/note-files.interceptor';
import type {
  StoredFile,
  UploadedFile,
} from '../../../src/common/files/uploaded-file';
import type { CreateNoteDto } from '../../../src/dto/notes/create-note.dto';
import type { NoteAttachment } from '../../../src/models/note.schema';
import { NotesRepository } from '../../../src/repositories/notes.repository';
import { SubjectsRepository } from '../../../src/repositories/subjects.repository';
import { CoursesRepository } from '../../../src/repositories/courses.repository';
import { NoteRequestsRepository } from '../../../src/repositories/note-requests.repository';
import { ListingsRepository } from '../../../src/repositories/listings.repository';
import { MarketplaceConversationsRepository } from '../../../src/repositories/marketplace-conversations.repository';
import { UsersRepository } from '../../../src/repositories/users.repository';
import { UsersService } from '../../../src/services/users.service';
import { NoteFilesService } from '../../../src/services/note-files.service';
import { MarketplaceFilesService } from '../../../src/services/marketplace-files.service';
import { NotesService } from '../../../src/services/notes.service';
import { ListingsService } from '../../../src/services/listings.service';
import { MarketplaceConversationsService } from '../../../src/services/marketplace-conversations.service';
import { UploadThingService } from '../../../src/services/uploadthing.service';
import { noteAttachment, png, storedFile } from '../fixtures';
import { readZip } from '../read-zip';

jest.mock('jose', () => ({}));

// Não importa AppModule/ConfigModule: não carrega .env nem abre ligações MongoDB.
describe('HTTP de ficheiros com guards reais e armazenamento/repositórios simulados', () => {
  let app: INestApplication;
  let server: Server;
  const ownerId = new Types.ObjectId();
  const otherId = new Types.ObjectId();
  const noteId = new Types.ObjectId().toString();
  const listingId = new Types.ObjectId().toString();
  const subjectId = new Types.ObjectId().toString();
  const content = new Map<string, Buffer>();
  const makeNote = () => ({
    _id: noteId,
    authorId: ownerId,
    subjectId,
    title: 'Apontamento de teste',
    description: 'Descrição',
    status: 'published',
    created_at: new Date(),
    updated_at: new Date(),
    attachments: [
      noteAttachment({ originalName: '../imagem.png', storageKey: 'nota_a' }),
      noteAttachment({ originalName: 'imagem.png', storageKey: 'nota_b' }),
    ],
  });
  let note: ReturnType<typeof makeNote>;
  const makeListing = () => ({
    _id: listingId,
    ownerId,
    kind: 'offer',
    type: 'donation',
    category: 'electronics',
    title: 'Calculadora',
    description: 'Descrição',
    condition: 'good',
    priceCents: null,
    status: 'active',
    images: [storedFile({ storageKey: 'marketplace_image' })],
    created_at: new Date(),
    updated_at: new Date(),
  });
  let listing: ReturnType<typeof makeListing>;
  let counter = 0;
  const storage = {
    uploadStoredFiles: jest.fn((files: UploadedFile[]) =>
      Promise.resolve(
        files.map((file) => {
          const storageKey = `test_${++counter}`;
          content.set(storageKey, file.buffer);
          return storedFile({
            storageKey,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
          });
        }),
      ),
    ),
    checkStoredFile: jest.fn((file: StoredFile) =>
      content.has(file.storageKey)
        ? Promise.resolve()
        : Promise.reject(new NotFoundException('Ficheiro não encontrado.')),
    ),
    openStoredFile: jest.fn((file: StoredFile) => {
      const buffer = content.get(file.storageKey);
      return buffer
        ? Promise.resolve(Readable.from([buffer]))
        : Promise.reject(new NotFoundException('Ficheiro não encontrado.'));
    }),
    deleteStoredFiles: jest.fn((keys: string[]) => {
      for (const key of keys) content.delete(key);
      return Promise.resolve();
    }),
    discardStoredFiles: jest.fn((keys: string[]) => {
      for (const key of keys) content.delete(key);
      return Promise.resolve();
    }),
  };
  const notesRepository = {
    findNoteById: jest.fn(() => Promise.resolve(note)),
    createNote: jest.fn(
      (dto: CreateNoteDto, _author: string, attachments: NoteAttachment[]) => {
        note = {
          ...note,
          title: dto.title,
          description: dto.description,
          attachments,
        };
        return Promise.resolve(note);
      },
    ),
    addNoteAttachments: jest.fn(
      (_snapshot: object, attachments: NoteAttachment[]) => {
        note = { ...note, attachments: [...note.attachments, ...attachments] };
        return Promise.resolve(note);
      },
    ),
    removeNoteAttachment: jest.fn((_snapshot: object, attachmentId: string) => {
      note = {
        ...note,
        attachments: note.attachments.filter(
          (file) => file.id.toString() !== attachmentId,
        ),
      };
      return Promise.resolve(note);
    }),
    deleteNote: jest.fn(() => Promise.resolve(true)),
  };

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [NotesController, MarketplaceController],
      providers: [
        NotesService,
        NoteFilesService,
        NoteFilesInterceptor,
        ListingsService,
        MarketplaceFilesService,
        AuthenticationGuard,
        RolesGuard,
        ProfileGuard,
        {
          provide: ConfigService,
          useValue: new ConfigService({
            KEYCLOAK_AUDIENCE: 'api',
            NOTES_MAX_IMAGES: '3',
            NOTES_MAX_PDFS: '1',
            NOTES_MAX_FILE_BYTES: '1024',
            NOTES_MAX_TOTAL_BYTES: '1024',
          }),
        },
        { provide: UploadThingService, useValue: storage },
        {
          provide: TokenVerifierService,
          useValue: {
            verify: (token: string) => {
              if (!['owner', 'other', 'admin', 'incomplete'].includes(token)) {
                return Promise.reject(
                  new UnauthorizedException('Sessão inválida.'),
                );
              }
              return Promise.resolve({
                sub: token,
                resource_access: {
                  api: { roles: [token === 'admin' ? 'admin' : 'user'] },
                },
              });
            },
          },
        },
        {
          provide: UsersService,
          useValue: {
            getOwnProfile: (payload: { sub: string }) =>
              Promise.resolve({
                _id: payload.sub === 'other' ? otherId : ownerId,
              }),
            isStaffOrAdmin: (payload: { sub: string }) =>
              payload.sub === 'admin',
            ensureStaffProfile: () => Promise.resolve(),
            ensureCompleteStudentProfile: (payload: { sub: string }) =>
              payload.sub === 'incomplete'
                ? Promise.reject(new ForbiddenException('Perfil incompleto.'))
                : Promise.resolve(),
          },
        },
        {
          provide: UsersRepository,
          useValue: {
            findUserDisplayNameById: () =>
              Promise.resolve({ username: 'autor' }),
          },
        },
        { provide: NotesRepository, useValue: notesRepository },
        {
          provide: SubjectsRepository,
          useValue: {
            findSubjectById: () =>
              Promise.resolve({ active: true, courseId: 'curso' }),
          },
        },
        {
          provide: CoursesRepository,
          useValue: { isCourseActive: () => Promise.resolve(true) },
        },
        { provide: NoteRequestsRepository, useValue: {} },
        {
          provide: ListingsRepository,
          useValue: {
            findListingById: () => Promise.resolve(listing),
            createListing: (data: object) =>
              Promise.resolve({ ...listing, ...data }),
            updateActiveListing: (_id: string, data: object) =>
              Promise.resolve({ ...listing, ...data }),
          },
        },
        {
          provide: MarketplaceConversationsRepository,
          useValue: {
            hasListingConversation: () => Promise.resolve(false),
          },
        },
        { provide: MarketplaceConversationsService, useValue: {} },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalGuards(
      module.get(AuthenticationGuard),
      module.get(RolesGuard),
      module.get(ProfileGuard),
    );
    await app.init();
    server = app.getHttpServer() as Server;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    note = makeNote();
    listing = makeListing();
    content.clear();
    for (const file of [...note.attachments, ...listing.images])
      content.set(file.storageKey, png);
  });

  afterAll(async () => {
    if (app) await app.close();
  });

  it('não permite uploads, alterações, leituras ou eliminações anónimos', async () => {
    for (const endpoint of [
      request(server).post('/notes'),
      request(server).post(`/notes/${noteId}/attachments`),
      request(server).get(
        `/notes/${noteId}/attachments/${note.attachments[0].id.toString()}/preview`,
      ),
      request(server).post(`/notes/${noteId}/download`),
      request(server).delete(`/notes/${noteId}`),
      request(server).post('/marketplace/listings'),
      request(server).put(`/marketplace/listings/${listingId}/images`),
      request(server).delete(`/marketplace/listings/${listingId}`),
      request(server).get(`/marketplace/listings/${listingId}/images/0`),
    ])
      await endpoint.expect(401);
    expect(storage.uploadStoredFiles).not.toHaveBeenCalled();
    expect(storage.openStoredFile).not.toHaveBeenCalled();
    expect(storage.deleteStoredFiles).not.toHaveBeenCalled();
  });

  it('mantém o multipart de criação e os metadados públicos dos apontamentos', async () => {
    const response = await request(server)
      .post('/notes')
      .set('Authorization', 'Bearer owner')
      .field('title', 'Apontamento de teste')
      .field('description', 'Descrição')
      .field('subjectId', subjectId)
      .attach('files', png, {
        filename: 'imagem.png',
        contentType: 'image/png',
      })
      .expect(201);
    const result = response.body as { attachments: Record<string, unknown>[] };
    expect(result.attachments[0]).toMatchObject({
      originalName: 'imagem.png',
      mimeType: 'image/png',
      size: png.length,
    });
    expect(result.attachments[0]).not.toHaveProperty('storageKey');
    expect(result.attachments[0]).not.toHaveProperty('url');
    expect(storage.uploadStoredFiles).toHaveBeenCalledTimes(1);
  });

  it('recusa sessões inválidas e perfis incompletos antes de processar ficheiros', async () => {
    await request(server)
      .post(`/notes/${noteId}/attachments`)
      .set('Authorization', 'Bearer invalido')
      .attach('files', png, 'imagem.png')
      .expect(401);
    await request(server)
      .post(`/notes/${noteId}/attachments`)
      .set('Authorization', 'Bearer incomplete')
      .attach('files', png, 'imagem.png')
      .expect(403);
    expect(storage.uploadStoredFiles).not.toHaveBeenCalled();
  });

  it('rejeita tamanho, quantidade, conteúdo e URLs do cliente antes do upload remoto', async () => {
    await request(server)
      .post(`/notes/${noteId}/attachments`)
      .set('Authorization', 'Bearer owner')
      .attach('files', png, {
        filename: 'imagem.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    await request(server)
      .post(`/notes/${noteId}/attachments`)
      .set('Authorization', 'Bearer owner')
      .attach('files', Buffer.alloc(1025), {
        filename: 'imagem.png',
        contentType: 'image/png',
      })
      .expect(413);
    const tooMany = request(server)
      .post('/notes')
      .set('Authorization', 'Bearer owner')
      .field('title', 'Apontamento de teste')
      .field('description', 'Descrição')
      .field('subjectId', subjectId);
    for (let index = 0; index < 4; index++)
      tooMany.attach('files', png, 'imagem.png');
    await tooMany.expect(400);
    await request(server)
      .post('/notes')
      .set('Authorization', 'Bearer owner')
      .field('title', 'Apontamento de teste')
      .field('description', 'Descrição')
      .field('subjectId', subjectId)
      .field('url', 'https://evil.example/ficheiro')
      .attach('files', png, 'imagem.png')
      .expect(400);
    expect(storage.uploadStoredFiles).not.toHaveBeenCalled();
  });

  it('aplica autoria e restrições administrativas sem contactar o fornecedor', async () => {
    await request(server)
      .post(`/notes/${noteId}/attachments`)
      .set('Authorization', 'Bearer other')
      .attach('files', png, 'imagem.png')
      .expect(403);
    await request(server)
      .delete(
        `/notes/${noteId}/attachments/${note.attachments[0].id.toString()}`,
      )
      .set('Authorization', 'Bearer other')
      .expect(403);
    await request(server)
      .patch(`/notes/${noteId}/restore`)
      .set('Authorization', 'Bearer owner')
      .expect(403);
    await request(server)
      .put(`/marketplace/listings/${listingId}/images`)
      .set('Authorization', 'Bearer other')
      .attach('images', png, 'imagem.png')
      .expect(403);
    expect(storage.uploadStoredFiles).not.toHaveBeenCalled();
    expect(storage.deleteStoredFiles).not.toHaveBeenCalled();
  });

  it('preserva os bytes, MIME, nome e headers da pré-visualização', async () => {
    const response = await request(server)
      .get(
        `/notes/${noteId}/attachments/${note.attachments[0].id.toString()}/preview`,
      )
      .set('Authorization', 'Bearer owner')
      .expect(200);
    expect(response.body as Buffer).toEqual(png);
    expect(response.headers).toMatchObject({
      'content-type': 'image/png',
      'content-length': String(png.length),
      'x-content-type-options': 'nosniff',
      'cache-control': 'private, no-store',
      'content-security-policy': 'sandbox',
    });
    expect(response.headers['content-disposition']).toContain(
      "filename*=UTF-8''imagem.png",
    );
  });

  function zipRequest(ids?: string[]) {
    const download = request(server)
      .post(`/notes/${noteId}/download`)
      .set('Authorization', 'Bearer owner');
    if (ids !== undefined) download.send({ attachmentIds: ids });
    return download.buffer(true).parse((response, callback) => {
      const chunks: Buffer[] = [];
      response.on('data', (chunk: Buffer) => chunks.push(chunk));
      response.on('end', () => callback(null, Buffer.concat(chunks)));
      response.on('error', callback);
    });
  }

  it('mantém download individual, ZIP completo e nomes sem colisões', async () => {
    const selected = await zipRequest([
      note.attachments[0].id.toString(),
    ]).expect(200);
    expect(readZip(selected.body as Buffer)).toEqual([
      { name: 'imagem.png', content: png },
    ]);
    expect(selected.headers).toMatchObject({
      'content-type': 'application/zip',
      'content-disposition': `attachment; filename="apontamento-${noteId}.zip"`,
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    });
    const all = await zipRequest().expect(200);
    expect(readZip(all.body as Buffer).map((entry) => entry.name)).toEqual([
      'imagem.png',
      'imagem (2).png',
    ]);
  });

  it('rejeita seleção vazia e responde 404 para ficheiros ausentes antes de enviar o ZIP', async () => {
    await request(server)
      .post(`/notes/${noteId}/download`)
      .set('Authorization', 'Bearer owner')
      .send({ attachmentIds: [] })
      .expect(400);
    content.delete(note.attachments[1].storageKey);
    await request(server)
      .post(`/notes/${noteId}/download`)
      .set('Authorization', 'Bearer owner')
      .expect(404);
    expect(storage.openStoredFile).not.toHaveBeenCalled();
  });

  it('mantém upload e leitura das fotografias sem expor chaves ou URLs remotos', async () => {
    const created = await request(server)
      .post('/marketplace/listings')
      .set('Authorization', 'Bearer owner')
      .field('kind', 'offer')
      .field('type', 'donation')
      .field('category', 'electronics')
      .field('title', 'Calculadora')
      .field('description', 'Descrição')
      .field('condition', 'good')
      .attach('images', png, 'imagem.png')
      .expect(201);
    expect((created.body as { images: string[] }).images).toEqual([
      `/marketplace/listings/${listingId}/images/0`,
    ]);
    const image = await request(server)
      .get(`/marketplace/listings/${listingId}/images/0`)
      .set('Authorization', 'Bearer owner')
      .expect(200);
    expect(image.body as Buffer).toEqual(png);
    expect(image.headers).toMatchObject({
      'content-type': 'image/png',
      'cache-control': 'private, no-store',
      'x-content-type-options': 'nosniff',
    });
  });

  it('comunica HTTP 502 e mantém a alteração já guardada se a limpeza remota falhar', async () => {
    storage.deleteStoredFiles.mockRejectedValueOnce(
      new BadGatewayException(
        'A alteração foi guardada, mas a eliminação dos ficheiros remotos ficou pendente.',
      ),
    );
    await request(server)
      .delete(
        `/notes/${noteId}/attachments/${note.attachments[0].id.toString()}`,
      )
      .set('Authorization', 'Bearer owner')
      .expect(502);
    expect(note.attachments).toHaveLength(1);
    expect(storage.discardStoredFiles).not.toHaveBeenCalled();
  });
});
