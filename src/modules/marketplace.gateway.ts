import { Injectable } from '@nestjs/common';
import {
  OnGatewayConnection,
  OnGatewayDisconnect,
  OnGatewayInit,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { JWTPayload } from 'jose';
import type { Namespace, Socket } from 'socket.io';
import { TokenVerifierService } from '../auth/token-verifier.service';
import { MarketplaceConversationsService } from '../services/marketplace-conversations.service';
import { UsersService } from '../services/users.service';

@Injectable()
@WebSocketGateway({ namespace: '/marketplace', maxHttpBufferSize: 4096 })
export class MarketplaceGateway
  implements OnGatewayInit, OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer() private readonly server!: Namespace;
  private readonly connectionTokens = new Map<string, string>();

  constructor(
    private readonly tokens: TokenVerifierService,
    private readonly users: UsersService,
    private readonly marketplace: MarketplaceConversationsService,
  ) {}

  private async authenticate(token: unknown): Promise<JWTPayload> {
    if (typeof token !== 'string' || !token)
      throw new Error('Sessão inválida.');
    const payload = await this.tokens.verify(token);
    if (this.users.isStaffOrAdmin(payload))
      await this.users.ensureStaffProfile(payload);
    else await this.users.ensureCompleteStudentProfile(payload);
    return payload;
  }

  afterInit(server: Namespace) {
    server.use((socket, next) => {
      const token: unknown = socket.handshake.auth?.token;
      void this.authenticate(token)
        .then(() => {
          if (typeof token !== 'string') throw new Error('Sessão inválida.');
          this.connectionTokens.set(socket.id, token);
          next();
        })
        .catch(() => next(new Error('Não foi possível autenticar a sessão.')));
    });
  }

  handleConnection(socket: Socket) {
    socket.on('message:send', (value: unknown) => {
      void this.sendMessage(socket, value);
    });
  }

  handleDisconnect(socket: Socket) {
    this.connectionTokens.delete(socket.id);
  }

  private async sendMessage(socket: Socket, value: unknown) {
    try {
      if (!value || typeof value !== 'object' || Array.isArray(value))
        throw new Error();
      const data = value as Record<string, unknown>;
      if (
        Object.keys(data).some(
          (key) => key !== 'conversationId' && key !== 'text',
        ) ||
        typeof data.conversationId !== 'string' ||
        !/^[a-f\d]{24}$/i.test(data.conversationId) ||
        typeof data.text !== 'string'
      )
        throw new Error();
      const payload = await this.authenticate(
        this.connectionTokens.get(socket.id),
      );
      const message = await this.marketplace.sendMarketplaceMessage(
        data.conversationId,
        payload,
        data.text,
      );
      await Promise.all(
        [...this.server.sockets.values()].map(async (recipient) => {
          try {
            const identity = await this.authenticate(
              this.connectionTokens.get(recipient.id),
            );
            await this.marketplace.findMarketplaceConversation(
              data.conversationId as string,
              identity,
            );
            recipient.emit('message:new', message);
          } catch {
            // An expired session or a non-participant never receives the message.
          }
        }),
      );
    } catch {
      socket.emit('message:error', {
        message: 'Não foi possível enviar a mensagem.',
      });
    }
  }
}
