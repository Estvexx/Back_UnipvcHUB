import type { OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { getClientRoles } from '../auth/client-roles';
import { TokenVerifierService } from '../auth/token-verifier.service';
import { UsersService } from '../services/users.service';
import { nextLisbonMidnight } from '../common/time/lisbon-day';

@WebSocketGateway({ namespace: '/spaces', maxHttpBufferSize: 4096 })
export class SpacesGateway implements OnGatewayInit, OnModuleDestroy {
  @WebSocketServer() private readonly server!: Namespace;
  private readonly audience: string;
  private midnightTimer?: NodeJS.Timeout;

  constructor(
    private readonly tokens: TokenVerifierService,
    private readonly users: UsersService,
    config: ConfigService,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  private async authenticate(socket: Socket) {
    const token: unknown = socket.handshake.auth?.token;
    if (typeof token !== 'string' || !token)
      throw new Error('Sessão inválida.');
    const identity = await this.tokens.verify(token);
    if (this.users.isStaffOrAdmin(identity))
      await this.users.ensureStaffProfile(identity);
    else if (getClientRoles(identity, this.audience).includes('user'))
      await this.users.ensureCompleteStudentProfile(identity);
    else throw new Error('Sem permissão.');
  }

  afterInit(server: Namespace) {
    server.use((socket, next) => {
      void this.authenticate(socket)
        .then(() => next())
        .catch(() => next(new Error('Não foi possível autenticar a sessão.')));
    });
    this.scheduleDailyReset(server);
  }

  private scheduleDailyReset(server: Namespace) {
    const now = new Date();
    this.midnightTimer = setTimeout(() => {
      // O aviso não contém dados de espaços. O cliente volta a consultá-los por HTTP.
      server.emit('spaces:dayChanged');
      this.scheduleDailyReset(server);
    }, nextLisbonMidnight(now).getTime() - now.getTime());
    this.midnightTimer.unref();
  }

  onModuleDestroy() {
    clearTimeout(this.midnightTimer);
  }

  async notifySpaceConditionsChanged(spaceId: string) {
    await Promise.all(
      [...this.server.sockets.values()].map(async (socket) => {
        try {
          await this.authenticate(socket);
          socket.emit('space:conditionsChanged', { spaceId });
        } catch {
          socket.disconnect();
        }
      }),
    );
  }
}
