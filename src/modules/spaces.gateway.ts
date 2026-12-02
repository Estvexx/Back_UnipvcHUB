import {
  BadRequestException,
  HttpException,
  type OnModuleDestroy,
  UnauthorizedException,
  ValidationPipe,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  OnGatewayInit,
  OnGatewayConnection,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import type { Namespace, Socket } from 'socket.io';
import { getClientRoles } from '../auth/client-roles';
import { TokenVerifierService } from '../auth/token-verifier.service';
import { UsersService } from '../services/users.service';
import { nextLisbonMidnight } from '../common/time/lisbon-day';
import { UpdateSpaceConditionsEventDto } from '../dto/spaces/update-space-conditions-event.dto';
import type { UpdateSpaceConditionsDto } from '../dto/spaces/update-space-conditions.dto';
import { SpacesService } from '../services/spaces.service';

type ConditionsUpdateResult =
  | { ok: true; data: SpaceConditions }
  | {
      ok: false;
      error: { statusCode: number; message: string | string[] };
    };

type SpaceConditions = Pick<
  Awaited<ReturnType<SpacesService['updateSpaceConditions']>>,
  'reportedAt' | 'updated_at'
> & {
  spaceId: string;
} & {
  [Field in keyof UpdateSpaceConditionsDto]-?: NonNullable<
    UpdateSpaceConditionsDto[Field]
  > | null;
};

@WebSocketGateway({ namespace: '/spaces', maxHttpBufferSize: 4096 })
export class SpacesGateway
  implements OnGatewayInit, OnGatewayConnection, OnModuleDestroy
{
  @WebSocketServer() private readonly server!: Namespace;
  private readonly audience: string;
  private midnightTimer?: NodeJS.Timeout;
  private readonly validation = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  constructor(
    private readonly tokens: TokenVerifierService,
    private readonly users: UsersService,
    config: ConfigService,
    private readonly spaces: SpacesService,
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

  handleConnection(socket: Socket) {
    socket.on(
      'space:updateConditions',
      (
        value: unknown,
        acknowledge?: (result: ConditionsUpdateResult) => void,
      ) => {
        void this.updateSpaceConditions(socket, value, acknowledge);
      },
    );
  }

  private async updateSpaceConditions(
    socket: Socket,
    value: unknown,
    acknowledge?: (result: ConditionsUpdateResult) => void,
  ) {
    let result: ConditionsUpdateResult;
    try {
      try {
        await this.authenticate(socket);
      } catch {
        throw new UnauthorizedException('Sessão inválida ou sem permissão.');
      }
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw new BadRequestException(
          'Indica os dados das condições do espaço.',
        );
      }
      const { spaceId, ...conditions }: UpdateSpaceConditionsEventDto =
        await this.validation.transform(value, {
          type: 'body',
          metatype: UpdateSpaceConditionsEventDto,
        });
      const space = await this.spaces.updateSpaceConditions(
        spaceId,
        conditions,
      );
      const data: SpaceConditions = {
        spaceId,
        occupancy: space.occupancy ?? null,
        noise: space.noise ?? null,
        wifi: space.wifi ?? null,
        status: space.status ?? null,
        reportedAt: space.reportedAt,
        updated_at: space.updated_at,
      };
      await this.notifySpaceConditionsChanged(data);
      result = { ok: true, data };
    } catch (error) {
      const statusCode =
        error instanceof HttpException ? error.getStatus() : 500;
      const response =
        error instanceof HttpException ? error.getResponse() : null;
      const message =
        statusCode < 500 && response
          ? typeof response === 'string'
            ? response
            : (response as { message: string | string[] }).message
          : 'Não foi possível atualizar as condições do espaço.';
      result = { ok: false, error: { statusCode, message } };
    }
    if (typeof acknowledge === 'function') {
      acknowledge(result);
    } else {
      socket.emit('space:conditionsResult', result);
    }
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

  private async notifySpaceConditionsChanged(data: SpaceConditions) {
    await Promise.all(
      [...this.server.sockets.values()].map(async (socket) => {
        try {
          await this.authenticate(socket);
          socket.emit('space:conditionsChanged', data);
        } catch {
          socket.disconnect();
        }
      }),
    );
  }
}
