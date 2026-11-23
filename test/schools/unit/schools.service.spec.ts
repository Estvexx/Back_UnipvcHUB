import { BadRequestException, NotFoundException } from '@nestjs/common';
import { ListSchoolsQueryDto } from '../../../src/dto/schools/list-schools-query.dto';
import type { SchoolsRepository } from '../../../src/repositories/schools.repository';
import { SchoolsService } from '../../../src/services/schools.service';

describe('SchoolsService', () => {
  const id = '507f1f77bcf86cd799439011';
  const school = { _id: id, name: 'Polo', code: 'PO', active: true };
  const repository = {
    createSchool: jest.fn(),
    listSchools: jest.fn(),
    findActiveSchoolById: jest.fn(),
    updateActiveSchool: jest.fn(),
    deactivateSchool: jest.fn(),
    restoreInactiveSchool: jest.fn(),
  };
  const service = new SchoolsService(
    repository as unknown as SchoolsRepository,
  );

  beforeEach(() => jest.resetAllMocks());

  it('delega a criação do polo', async () => {
    const dto = { name: 'Polo', code: 'PO' };
    repository.createSchool.mockResolvedValue(school);
    await expect(service.createSchool(dto)).resolves.toEqual(school);
    expect(repository.createSchool).toHaveBeenCalledWith(dto);
  });

  it.each([false, true])(
    'constrói a paginação (inclui inativos: %s)',
    async (includeInactive) => {
      const query = Object.assign(new ListSchoolsQueryDto(), {
        page: 2,
        limit: 3,
      });
      repository.listSchools.mockResolvedValue({ data: [school], total: 7 });
      await expect(
        service.listSchools(query, includeInactive),
      ).resolves.toEqual({
        data: [school],
        meta: { page: 2, limit: 3, total: 7, totalPages: 3 },
      });
      expect(repository.listSchools).toHaveBeenCalledWith(
        query,
        includeInactive,
      );
    },
  );

  it('rejeita uma atualização vazia sem consultar o repositório', async () => {
    await expect(service.updateSchool(id, {})).rejects.toBeInstanceOf(
      BadRequestException,
    );
    expect(repository.updateActiveSchool).not.toHaveBeenCalled();
  });

  it.each([
    ['findSchoolById', 'findActiveSchoolById', [id]],
    ['updateSchool', 'updateActiveSchool', [id, { name: 'Polo novo' }]],
    ['deactivateSchool', 'deactivateSchool', [id]],
    ['restoreSchool', 'restoreInactiveSchool', [id]],
  ] as const)(
    '%s devolve o polo ou 404',
    async (method, repositoryMethod, args) => {
      const call = () =>
        (service[method] as (...values: any[]) => Promise<unknown>)(...args);
      repository[repositoryMethod]
        .mockResolvedValueOnce(school)
        .mockResolvedValueOnce(null);
      await expect(call()).resolves.toEqual(school);
      expect(repository[repositoryMethod]).toHaveBeenCalledWith(...args);
      await expect(call()).rejects.toBeInstanceOf(NotFoundException);
    },
  );
});
