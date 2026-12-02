import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import { SpacesGateway } from '../../../src/modules/spaces.gateway';

jest.mock('../../../src/auth/token-verifier.service', () => ({
  TokenVerifierService: class {},
}));

describe('Condições por WebSocket', () => {
  const spaceId = '507f1f77bcf86cd799439011';
  const now = new Date('2026-12-02T12:00:00Z');
  const savedSpace = {
    occupancy: 40,
    noise: 'low',
    wifi: 'good',
    status: 'open',
    reportedAt: { occupancy: now, noise: now, wifi: now, status: now },
    updated_at: now,
    name: 'Sala A',
    __v: 2,
  };
  const expectedData = {
    spaceId,
    occupancy: 40,
    noise: 'low',
    wifi: 'good',
    status: 'open',
    reportedAt: {
      occupancy: now.toISOString(),
      noise: now.toISOString(),
      wifi: now.toISOString(),
      status: now.toISOString(),
    },
    updated_at: now.toISOString(),
  };
  const spaces = { updateSpaceConditions: jest.fn() };
  const tokens = { verify: jest.fn() };
  const users = {
    isStaffOrAdmin: jest.fn(),
    ensureStaffProfile: jest.fn(),
    ensureCompleteStudentProfile: jest.fn(),
  };
  let server: Server;
  let gateway: SpacesGateway;
  let url: string;
  let clients: Socket[];

  beforeEach(async () => {
    jest.resetAllMocks();
    tokens.verify.mockImplementation(async (token: string) => {
      if (token === 'inválido') throw new Error('token inválido');
      return { resource_access: { api: { roles: [token] } } };
    });
    users.isStaffOrAdmin.mockImplementation(
      (identity) =>
        identity.resource_access.api.roles.includes('staff') ||
        identity.resource_access.api.roles.includes('admin'),
    );
    spaces.updateSpaceConditions.mockResolvedValue(savedSpace);
    const http = createServer();
    server = new Server(http);
    const namespace = server.of('/spaces');
    gateway = new SpacesGateway(
      tokens as never,
      users as never,
      new ConfigService({ KEYCLOAK_AUDIENCE: 'api' }),
      spaces as never,
    );
    Object.assign(gateway, { server: namespace });
    gateway.afterInit(namespace);
    namespace.on('connection', (socket) => gateway.handleConnection(socket));
    clients = [];
    await new Promise<void>((resolve) => http.listen(0, '127.0.0.1', resolve));
    url = `http://127.0.0.1:${(http.address() as AddressInfo).port}/spaces`;
  });

  afterEach(async () => {
    clients.forEach((client) => {
      client.disconnect();
    });
    gateway.onModuleDestroy();
    await server.close();
  });

  function connect(token = 'user') {
    const client = io(url, {
      autoConnect: false,
      reconnection: false,
      auth: { token },
    });
    clients.push(client);
    return new Promise<Socket>((resolve, reject) => {
      client.once('connect', () => resolve(client));
      client.once('connect_error', reject);
      client.connect();
    });
  }

  it('guarda as condições, confirma o resultado e difunde os valores sem a ficha do espaço', async () => {
    const sender = await connect();
    const recipient = await connect();
    const received = [sender, recipient].map(
      (client) =>
        new Promise((resolve) =>
          client.once('space:conditionsChanged', resolve),
        ),
    );
    const result = await sender
      .timeout(2000)
      .emitWithAck('space:updateConditions', {
        spaceId,
        occupancy: 40,
      });
    expect(result).toEqual({ ok: true, data: expectedData });
    expect(spaces.updateSpaceConditions).toHaveBeenCalledWith(spaceId, {
      occupancy: 40,
    });
    await expect(Promise.all(received)).resolves.toEqual([
      expectedData,
      expectedData,
    ]);
  });

  it.each(['staff', 'admin'])(
    'permite atualizar com o papel %s',
    async (role) => {
      const client = await connect(role);
      const result = await client
        .timeout(2000)
        .emitWithAck('space:updateConditions', {
          spaceId,
          status: 'closed',
        });
      expect(result.ok).toBe(true);
      expect(users.ensureStaffProfile).toHaveBeenCalled();
    },
  );

  it.each(['inválido', 'outro'])(
    'rejeita a ligação com token/papel %s',
    async (token) => {
      await expect(connect(token)).rejects.toThrow('autenticar');
      expect(spaces.updateSpaceConditions).not.toHaveBeenCalled();
    },
  );

  it('rejeita um aluno com perfil incompleto', async () => {
    users.ensureCompleteStudentProfile.mockRejectedValue(
      new Error('perfil incompleto'),
    );
    await expect(connect()).rejects.toThrow('autenticar');
    expect(spaces.updateSpaceConditions).not.toHaveBeenCalled();
  });

  it.each([
    null,
    [],
    'inválido',
    { spaceId: 'inválido', occupancy: 10 },
    { occupancy: 10 },
    { spaceId, occupancy: null },
    { spaceId, occupancy: 1.5 },
    { spaceId, occupancy: -1 },
    { spaceId, occupancy: 101 },
    { spaceId, noise: 'extreme' },
    { spaceId, wifi: 'fast' },
    { spaceId, status: 'unknown' },
    { spaceId, active: false },
    { spaceId, name: 'Outro nome', noise: 'low' },
  ])(
    'rejeita a entrada inválida %j sem guardar ou difundir',
    async (payload) => {
      const client = await connect();
      const changed = jest.fn();
      client.on('space:conditionsChanged', changed);
      const result = await client
        .timeout(2000)
        .emitWithAck('space:updateConditions', payload);
      expect(result).toMatchObject({ ok: false, error: { statusCode: 400 } });
      expect(spaces.updateSpaceConditions).not.toHaveBeenCalled();
      expect(changed).not.toHaveBeenCalled();
    },
  );

  it.each([
    [new BadRequestException('Indica pelo menos uma condição.'), 400],
    [new NotFoundException('Espaço não encontrado.'), 404],
    [new Error('detalhes internos da base de dados'), 500],
  ])(
    'devolve o erro do service sem difundir alterações',
    async (error, statusCode) => {
      const client = await connect();
      spaces.updateSpaceConditions.mockRejectedValue(error);
      const changed = jest.fn();
      client.on('space:conditionsChanged', changed);
      const result = await client
        .timeout(2000)
        .emitWithAck('space:updateConditions', { spaceId });
      expect(result).toMatchObject({ ok: false, error: { statusCode } });
      expect(JSON.stringify(result)).not.toContain('detalhes internos');
      expect(changed).not.toHaveBeenCalled();
    },
  );

  it('volta a autenticar antes de aceitar uma alteração', async () => {
    const client = await connect();
    tokens.verify.mockRejectedValue(new Error('token expirado'));
    const result = await client
      .timeout(2000)
      .emitWithAck('space:updateConditions', {
        spaceId,
        noise: 'low',
      });
    expect(result).toMatchObject({ ok: false, error: { statusCode: 401 } });
    expect(spaces.updateSpaceConditions).not.toHaveBeenCalled();
  });

  it('não difunde dados para uma sessão expirada', async () => {
    const sender = await connect('user');
    const recipient = await connect('staff');
    tokens.verify.mockImplementation(async (token: string) => {
      if (token === 'staff') throw new Error('token expirado');
      return { resource_access: { api: { roles: ['user'] } } };
    });
    const changed = jest.fn();
    recipient.on('space:conditionsChanged', changed);
    const disconnected = new Promise((resolve) =>
      recipient.once('disconnect', resolve),
    );
    const result = await sender
      .timeout(2000)
      .emitWithAck('space:updateConditions', {
        spaceId,
        wifi: 'good',
      });
    expect(result.ok).toBe(true);
    await disconnected;
    expect(changed).not.toHaveBeenCalled();
  });

  it('envia um evento de resultado quando o cliente não fornece callback', async () => {
    const client = await connect();
    const received = new Promise((resolve) =>
      client.once('space:conditionsResult', resolve),
    );
    client.emit('space:updateConditions', { spaceId, occupancy: 0 });
    await expect(received).resolves.toEqual({ ok: true, data: expectedData });
  });
});
