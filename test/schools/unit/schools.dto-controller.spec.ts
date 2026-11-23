import { PATH_METADATA } from '@nestjs/common/constants';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ROLES_KEY } from '../../../src/auth/decorators/roles.decorator';
import { SchoolsController } from '../../../src/controllers/schools.controller';
import { CreateSchoolDto } from '../../../src/dto/schools/create-school.dto';
import { ListSchoolsQueryDto } from '../../../src/dto/schools/list-schools-query.dto';
import { UpdateSchoolDto } from '../../../src/dto/schools/update-school.dto';
import { SchoolSchema } from '../../../src/models/school.schema';
import type { SchoolsService } from '../../../src/services/schools.service';

describe('DTOs de schools', () => {
  it('mantém as transformações e a validação dos DTOs de entrada', async () => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: ' Escola Superior ',
      code: ' estg ',
    });
    expect(dto).toEqual({ name: 'Escola Superior', code: 'ESTG' });
    expect(await validate(dto)).toHaveLength(0);
    const query = plainToInstance(ListSchoolsQueryDto, {
      page: '2',
      limit: '5',
    });
    expect(query.page).toBe(2);
    expect(query.limit).toBe(5);
    expect(await validate(query)).toHaveLength(0);
  });

  it.each([
    ['123456', true],
    ['', false],
    [' ', false],
    ['1234567', true],
    ['a'.repeat(100), true],
    ['a'.repeat(101), false],
    [' Escola  Superior ', true],
  ])('valida o comprimento do nome %s', async (name, valid) => {
    const dto = plainToInstance(CreateSchoolDto, { name, code: 'AB' });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'name')).toBe(!valid);
    if (name === ' Escola  Superior ') {
      expect(dto.name).toBe('Escola  Superior');
    }
  });

  it.each([
    ['a', false],
    ['ab', true],
    ['abcdefgh', true],
    ['abcdefghi', false],
    ['a1', false],
    ['a-b', false],
    ['a b', false],
    ['aç', false],
    [' ab ', true],
  ])('valida o código %s', async (code, valid) => {
    const dto = plainToInstance(CreateSchoolDto, {
      name: 'Escola Superior',
      code,
    });
    const errors = await validate(dto);
    expect(errors.some((error) => error.property === 'code')).toBe(!valid);
  });

  it('aplica as regras aos campos presentes na atualização e rejeita null', async () => {
    expect(await validate(plainToInstance(UpdateSchoolDto, {}))).toHaveLength(
      0,
    );
    for (const values of [
      { name: ' ' },
      { code: 'A1' },
      { name: null },
      { code: null },
    ]) {
      expect(
        (await validate(plainToInstance(UpdateSchoolDto, values))).length,
      ).toBeGreaterThan(0);
    }
    const dto = plainToInstance(UpdateSchoolDto, {
      name: ' Escola Superior ',
      code: ' estg ',
    });
    expect(dto).toEqual({ name: 'Escola Superior', code: 'ESTG' });
    expect(await validate(dto)).toHaveLength(0);
  });

  it('define um índice único que ignora maiúsculas e acentos', () => {
    expect(SchoolSchema.indexes()).toEqual(
      expect.arrayContaining([
        [
          { name: 1 },
          expect.objectContaining({
            unique: true,
            collation: { locale: 'pt', strength: 1 },
          }),
        ],
      ]),
    );
  });
});

describe('Listagens de escolas', () => {
  it('reserva a rota all para administradores e inclui polos inativos', async () => {
    const listSchools = jest.fn().mockResolvedValue(undefined);
    const controller = new SchoolsController({
      listSchools,
    } as unknown as SchoolsService);
    const query = new ListSchoolsQueryDto();

    await controller.findAll(query);
    expect(listSchools).toHaveBeenCalledWith(query);
    await controller.findAllForAdmin(query);
    expect(listSchools).toHaveBeenCalledWith(query, true);
    const handler = Object.getOwnPropertyDescriptor(
      SchoolsController.prototype,
      'findAllForAdmin',
    )!.value as object;
    expect(Reflect.getMetadata(PATH_METADATA, handler)).toBe('all');
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(['admin']);
  });

  it('delega as operações individuais no service', () => {
    const service = {
      createSchool: jest.fn(),
      findSchoolById: jest.fn(),
      updateSchool: jest.fn(),
      restoreSchool: jest.fn(),
      deactivateSchool: jest.fn(),
    };
    const controller = new SchoolsController(
      service as unknown as SchoolsService,
    );
    const id = '507f1f77bcf86cd799439011';
    const create = { name: 'Polo', code: 'PO' };
    const update = { name: 'Polo novo' };
    controller.create(create);
    controller.findOne(id);
    controller.update(id, update);
    controller.restore(id);
    controller.remove(id);
    expect(service.createSchool).toHaveBeenCalledWith(create);
    expect(service.findSchoolById).toHaveBeenCalledWith(id);
    expect(service.updateSchool).toHaveBeenCalledWith(id, update);
    expect(service.restoreSchool).toHaveBeenCalledWith(id);
    expect(service.deactivateSchool).toHaveBeenCalledWith(id);
  });

  it.each([
    ['create', ['admin', 'staff']],
    ['findAllForAdmin', ['admin']],
    ['update', ['admin']],
    ['restore', ['admin']],
    ['remove', ['admin']],
  ])('define os papéis da operação %s', (method, roles) => {
    const handler = Object.getOwnPropertyDescriptor(
      SchoolsController.prototype,
      method,
    )!.value as object;
    expect(Reflect.getMetadata(ROLES_KEY, handler)).toEqual(roles);
  });
});

describe('validação da paginação', () => {
  it.each([
    { page: '0' },
    { page: '1.5' },
    { limit: '0' },
    { limit: '101' },
    { sortBy: 'active' },
    { order: 'descending' },
  ])('rejeita uma pesquisa inválida: %j', async (values) => {
    const dto = plainToInstance(ListSchoolsQueryDto, values);
    expect((await validate(dto)).length).toBeGreaterThan(0);
  });
});
