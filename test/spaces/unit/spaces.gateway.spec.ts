import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { ConfigService } from '@nestjs/config';
import { Server } from 'socket.io';
import { io, type Socket } from 'socket.io-client';
import { SpacesGateway } from '../../../src/modules/spaces.gateway';

jest.mock('../../../src/auth/token-verifier.service', () => ({
  TokenVerifierService: class {},
}));

describe('Notificações de condições', () => {
  it('notifica dois clientes autenticados e rejeita uma sessão inválida', async () => {
    const http = createServer();
    const server = new Server(http);
    const namespace = server.of('/spaces');
    const tokens = {
      verify: async (token: string) => {
        if (token !== 'teste') throw new Error();
        return { resource_access: { api: { roles: ['user'] } } };
      },
    };
    const users = {
      isStaffOrAdmin: () => false,
      ensureCompleteStudentProfile: jest.fn(),
    };
    const gateway = new SpacesGateway(
      tokens as never,
      users as never,
      new ConfigService({ KEYCLOAK_AUDIENCE: 'api' }),
    );
    Object.assign(gateway, { server: namespace });
    gateway.afterInit(namespace);
    const clients: Socket[] = [];
    try {
      await new Promise<void>((resolve) =>
        http.listen(0, '127.0.0.1', resolve),
      );
      const url = `http://127.0.0.1:${(http.address() as AddressInfo).port}/spaces`;
      function connect(token: string) {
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
      await expect(connect('inválido')).rejects.toThrow('autenticar');
      const connected = await Promise.all([connect('teste'), connect('teste')]);
      const received = connected.map(
        (client) =>
          new Promise((resolve) =>
            client.once('space:conditionsChanged', resolve),
          ),
      );
      await gateway.notifySpaceConditionsChanged('sala');
      await expect(Promise.all(received)).resolves.toEqual([
        { spaceId: 'sala' },
        { spaceId: 'sala' },
      ]);
    } finally {
      clients.forEach((client) => client.disconnect());
      gateway.onModuleDestroy();
      await server.close();
    }
  });
});
