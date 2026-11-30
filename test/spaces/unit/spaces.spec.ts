import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { model, Types } from 'mongoose';
import { nextLisbonMidnight } from '../../../src/common/time/lisbon-day';
import { UpdateSpaceConditionsDto } from '../../../src/dto/spaces/update-space-conditions.dto';
import { Space, SpaceSchema } from '../../../src/models/space.schema';
import { SpacesService } from '../../../src/services/spaces.service';

jest.mock('../../../src/modules/spaces.gateway', () => ({
  SpacesGateway: class {},
}));

describe('Condições de espaços', () => {
  const spaces = model<Space>('SpacesUnit', SpaceSchema);
  const id = new Types.ObjectId().toString();
  const repository = {
    findActiveSpaceById: jest.fn(),
    updateSpaceConditions: jest.fn(),
  };
  const gateway = { notifySpaceConditionsChanged: jest.fn() };
  const service = new SpacesService(
    repository as never,
    {} as never,
    gateway as never,
    {} as never,
  );

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it.each([
    ['2026-01-15T12:00Z', '2026-01-16T00:00:00.000Z'],
    ['2026-07-15T22:59Z', '2026-07-15T23:00:00.000Z'],
    ['2026-07-15T23:00Z', '2026-07-16T23:00:00.000Z'],
    ['2026-03-29T00:00Z', '2026-03-29T23:00:00.000Z'],
    ['2026-10-24T23:00Z', '2026-10-26T00:00:00.000Z'],
  ])('calcula a meia-noite seguinte a %s', (now, expected) => {
    expect(nextLisbonMidnight(new Date(now)).toISOString()).toBe(expected);
  });

  it('distingue 0% de uma indicação expirada ou sem data', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-07-15T23:01Z'));
    repository.findActiveSpaceById.mockResolvedValue(
      new spaces({
        occupancy: 0,
        noise: 'low',
        status: 'open',
        reportedAt: {
          occupancy: new Date(),
          noise: new Date('2026-07-15T22:59Z'),
        },
      }),
    );
    expect(await service.findSpaceById(id)).toMatchObject({
      occupancy: 0,
      noise: null,
      wifi: null,
      status: null,
      reportedAt: {
        occupancy: new Date(),
        noise: null,
        wifi: null,
        status: null,
      },
    });
  });

  it('não notifica sobre pedidos vazios nem alterações não guardadas', async () => {
    await expect(
      service.updateSpaceConditions(
        id,
        plainToInstance(UpdateSpaceConditionsDto, {}),
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.updateSpaceConditions).not.toHaveBeenCalled();
    repository.updateSpaceConditions.mockResolvedValue(null);
    await expect(
      service.updateSpaceConditions(id, { noise: 'low' }),
    ).rejects.toThrow('Espaço não encontrado');
    expect(gateway.notifySpaceConditionsChanged).not.toHaveBeenCalled();
  });

  it.each([
    { occupancy: null },
    { occupancy: 1.5 },
    { occupancy: 101 },
    { active: false },
  ])('rejeita a indicação inválida %j', async (body) => {
    const pipe = new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
    });
    await expect(
      pipe.transform(body, {
        type: 'body',
        metatype: UpdateSpaceConditionsDto,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
