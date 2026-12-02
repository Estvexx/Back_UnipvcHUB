import { BadRequestException, ValidationPipe } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { model, Types } from 'mongoose';
import { nextLisbonMidnight } from '../../../src/common/time/lisbon-day';
import { UpdateSpaceConditionsDto } from '../../../src/dto/spaces/update-space-conditions.dto';
import { UpdateSpaceDto } from '../../../src/dto/spaces/update-space.dto';
import { Space, SpaceSchema } from '../../../src/models/space.schema';
import { SpacesService } from '../../../src/services/spaces.service';

describe('Condições de espaços', () => {
  const spaces = model<Space>('SpacesUnit', SpaceSchema);
  const id = new Types.ObjectId().toString();
  const repository = {
    findActiveSpaceById: jest.fn(),
    updateSpaceConditions: jest.fn(),
  };
  const service = new SpacesService(
    repository as never,
    {} as never,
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

  it('rejeita pedidos vazios e espaços inexistentes ou inativos', async () => {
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
  });

  it('guarda uma indicação parcial e apresenta apenas condições do dia', async () => {
    jest.useFakeTimers().setSystemTime(new Date('2026-12-02T12:00Z'));
    repository.updateSpaceConditions.mockResolvedValue(
      new spaces({
        occupancy: 0,
        noise: 'high',
        reportedAt: {
          occupancy: new Date(),
          noise: new Date('2026-12-01T12:00Z'),
        },
      }),
    );
    await expect(
      service.updateSpaceConditions(id, { occupancy: 0 }),
    ).resolves.toMatchObject({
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
    expect(repository.updateSpaceConditions).toHaveBeenCalledWith(id, {
      occupancy: 0,
    });
  });

  it.each(['occupancy', 'noise', 'wifi', 'status'])(
    'não permite alterar %s pelo DTO HTTP da ficha',
    async (field) => {
      const pipe = new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      });
      await expect(
        pipe.transform(
          { [field]: 'valor' },
          { type: 'body', metatype: UpdateSpaceDto },
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
    },
  );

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
