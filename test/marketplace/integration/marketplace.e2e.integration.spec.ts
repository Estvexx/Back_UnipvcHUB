import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import type { Server } from 'node:http';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import type { AddressInfo } from 'node:net';
import type { Connection } from 'mongoose';
import { io, type Socket } from 'socket.io-client';
import request from 'supertest';
import { AppModule } from '../../../src/app.module';
import { TokenVerifierService } from '../../../src/auth/token-verifier.service';
import { UploadThingService } from '../../../src/services/uploadthing.service';
import type { UploadedFile, StoredFile } from '../../../src/common/files/uploaded-file';

jest.mock('jose', () => ({
  createRemoteJWKSet: jest.fn(),
  jwtVerify: jest.fn(),
  errors: {
    JWKSTimeout: class extends Error {},
    JOSEError: class extends Error {},
  },
}));

describe('Marketplace HTTP e Socket.IO', () => {
  let app: INestApplication;
  let connection: Connection;
  let base: string;
  const uploadedFiles = new Map<string, Buffer>();
  const sockets: Socket[] = [];
  const dbName = `marketplace_e2e_test_${randomUUID().replace(/-/g, '')}`;
  const auth = (name: string) => `Bearer ${name}`;

  function waitFor(socket: Socket, event: string): Promise<unknown> {
    return new Promise((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error(`Evento ${event} não recebido.`)),
        5000,
      );
      socket.once(event, (value) => {
        clearTimeout(timer);
        resolve(value);
      });
    });
  }

  async function connect(name: string) {
    const socket = io(`${base}/marketplace`, {
      auth: { token: name },
      forceNew: true,
      reconnection: false,
    });
    sockets.push(socket);
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(
        () => reject(new Error('Ligação Socket.IO expirada.')),
        5000,
      );
      socket.once('connect', () => {
        clearTimeout(timer);
        resolve();
      });
      socket.once('connect_error', (error) => {
        clearTimeout(timer);
        reject(error);
      });
    });
    return socket;
  }

  beforeAll(async () => {
    const uri = process.env.MONGODB_TEST_URI;
    if (
      !uri ||
      !/^mongodb(?:\+srv)?:\/\/[^/]+\/[a-zA-Z0-9_-]+_test(?:\?|$)/.test(uri)
    )
      throw new Error(
        'MONGODB_TEST_URI deve indicar uma base de teste terminada em _test.',
      );
    process.env.MONGODB_URI = uri.replace(
      /\/[a-zA-Z0-9_-]+_test(?=\?|$)/,
      `/${dbName}`,
    );
    process.env.KEYCLOAK_ISSUER = 'https://keycloak.invalid/realms/test';
    process.env.KEYCLOAK_AUDIENCE = 'api';
    const module = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(UploadThingService)
      .useValue({
        uploadStoredFiles: (files: UploadedFile[]) => files.map((file) => {
          const storageKey = randomUUID();
          uploadedFiles.set(storageKey, file.buffer);
          return {
            storageKey, url: `https://test.ufs.sh/f/${storageKey}`,
            originalName: file.originalname, mimeType: file.mimetype, size: file.size,
          };
        }),
        openStoredFile: (file: StoredFile) => Readable.from([uploadedFiles.get(file.storageKey)!]),
        deleteStoredFiles: (keys: string[]) => { for (const key of keys) uploadedFiles.delete(key); },
        discardStoredFiles: (keys: string[]) => { for (const key of keys) uploadedFiles.delete(key); },
      })
      .overrideProvider(TokenVerifierService)
      .useValue({
        verify: (token: string) => {
          if (!['owner', 'buyer', 'other'].includes(token))
            throw new Error('Token inválido');
          return Promise.resolve({
            sub: token,
            preferred_username: token,
            email: `${token}@example.test`,
            resource_access: { api: { roles: ['admin'] } },
          });
        },
      })
      .compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.listen(0, '127.0.0.1');
    connection = app.get<Connection>(getConnectionToken());
    const httpServer = app.getHttpServer() as Server;
    base = `http://127.0.0.1:${(httpServer.address() as AddressInfo).port}`;
  }, 30000);

  afterAll(async () => {
    for (const socket of sockets) socket.disconnect();
    if (connection?.name === dbName) await connection.dropDatabase();
    if (app) await app.close();
    uploadedFiles.clear();
  });

  it('rejeita ligações Socket.IO sem sessão válida', async () => {
    const socket = io(`${base}/marketplace`, {
      auth: { token: 'invalid' },
      forceNew: true,
      reconnection: false,
    });
    sockets.push(socket);
    await expect(waitFor(socket, 'connect_error')).resolves.toBeInstanceOf(
      Error,
    );
  });

  it('cria pedido, protege chat, entrega mensagens e oculta publicação retirada', async () => {
    const server = app.getHttpServer() as Server;
    const created = await request(server)
      .post('/marketplace/listings')
      .set('Authorization', auth('owner'))
      .field('kind', 'request')
      .field('type', 'sale')
      .field('title', 'Procuro calculadora')
      .field('description', 'Para estudar')
      .field('category', 'electronics')
      .expect(201);
    const id = (created.body as { id: string }).id;
    const conversation = await request(server)
      .post(`/marketplace/listings/${id}/conversations`)
      .set('Authorization', auth('buyer'))
      .expect(201);
    const conversationId = (conversation.body as { id: string }).id;
    await request(server)
      .get(`/marketplace/conversations/${conversationId}/messages`)
      .set('Authorization', auth('other'))
      .expect(404);
    const owner = await connect('owner');
    const buyer = await connect('buyer');
    const other = await connect('other');
    const forbiddenMessages = jest.fn();
    other.on('message:new', forbiddenMessages);
    const received = waitFor(owner, 'message:new');
    const senderReceived = waitFor(buyer, 'message:new');
    const rejected = waitFor(other, 'message:error');
    other.emit('message:send', { conversationId, text: 'Intrusão' });
    expect(await rejected).toHaveProperty('message');
    buyer.emit('message:send', { conversationId, text: 'Olá!' });
    expect(await received).toMatchObject({ text: 'Olá!' });
    expect(await senderReceived).toMatchObject({ text: 'Olá!' });
    await request(server)
      .delete(`/marketplace/listings/${id}`)
      .set('Authorization', auth('owner'))
      .expect(204);
    await request(server)
      .get(`/marketplace/listings/${id}`)
      .set('Authorization', auth('buyer'))
      .expect(404);
    const chat = await request(server)
      .get(`/marketplace/conversations/${conversationId}`)
      .set('Authorization', auth('buyer'))
      .expect(200);
    expect((chat.body as { listing: unknown }).listing).toBeNull();
    const afterClose = waitFor(owner, 'message:new');
    buyer.emit('message:send', { conversationId, text: 'Até breve' });
    expect(await afterClose).toMatchObject({ text: 'Até breve' });
    expect(forbiddenMessages).not.toHaveBeenCalled();
  }, 30000);

  it('valida fotografias e protege a edição de ofertas', async () => {
    const server = app.getHttpServer() as Server;
    const png = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0]);
    await request(server)
      .post('/marketplace/listings')
      .set('Authorization', auth('owner'))
      .field('kind', 'offer')
      .field('type', 'sale')
      .field('title', 'Calculadora')
      .field('description', 'Em bom estado')
      .field('category', 'electronics')
      .field('condition', 'good')
      .field('priceCents', '2000')
      .expect(400);
    const created = await request(server)
      .post('/marketplace/listings')
      .set('Authorization', auth('owner'))
      .field('kind', 'offer')
      .field('type', 'sale')
      .field('title', 'Calculadora')
      .field('description', 'Em bom estado')
      .field('category', 'electronics')
      .field('condition', 'good')
      .field('priceCents', '2000')
      .attach('images', png, {
        filename: 'calculadora.png',
        contentType: 'image/png',
      })
      .expect(201);
    const id = (created.body as { id: string }).id;
    await request(server)
      .get(`/marketplace/listings/${id}/images/0`)
      .set('Authorization', auth('buyer'))
      .expect('Content-Type', /image\/png/)
      .expect(200);
    await request(server)
      .patch(`/marketplace/listings/${id}`)
      .set('Authorization', auth('other'))
      .send({ title: 'Outro título' })
      .expect(403);
    await request(server)
      .patch(`/marketplace/listings/${id}`)
      .set('Authorization', auth('owner'))
      .send({ type: 'loan' })
      .expect(400);
    await request(server)
      .patch(`/marketplace/listings/${id}`)
      .set('Authorization', auth('owner'))
      .send({ priceCents: 1500 })
      .expect(200);
    await request(server)
      .post(`/marketplace/listings/${id}/complete`)
      .set('Authorization', auth('other'))
      .expect(204);
    await request(server)
      .post(`/marketplace/listings/${id}/conversations`)
      .set('Authorization', auth('buyer'))
      .expect(404);
  }, 30000);
});
