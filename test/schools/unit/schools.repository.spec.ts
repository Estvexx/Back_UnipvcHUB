import type { Connection, Model } from 'mongoose';
import { ListSchoolsQueryDto } from '../../../src/dto/schools/list-schools-query.dto';
import type { School } from '../../../src/models/school.schema';
import { SchoolsRepository } from '../../../src/repositories/schools.repository';

describe('SchoolsRepository', () => {
  const schoolModel = {
    exists: jest.fn(),
    find: jest.fn(),
    countDocuments: jest.fn(),
  };
  const repository = new SchoolsRepository(
    schoolModel as unknown as Model<School>,
    {} as never,
    {} as never,
    {} as never,
    {} as never,
    {} as Connection,
  );

  beforeEach(() => jest.resetAllMocks());

  it.each([
    [{ _id: 'id' }, true],
    [null, false],
  ])('verifica a existência de um polo ativo', async (result, expected) => {
    schoolModel.exists.mockResolvedValue(result);
    await expect(repository.isSchoolActive('id')).resolves.toBe(expected);
    expect(schoolModel.exists).toHaveBeenCalledWith({
      _id: 'id',
      active: true,
    });
  });

  it.each([
    [false, { active: true }],
    [true, {}],
  ])(
    'aplica filtros e ordenação na listagem',
    async (includeInactive, filter) => {
      const chain = {
        sort: jest.fn().mockReturnThis(),
        skip: jest.fn().mockReturnThis(),
        limit: jest.fn().mockReturnThis(),
        exec: jest.fn().mockResolvedValue([]),
      };
      schoolModel.find.mockReturnValue(chain);
      schoolModel.countDocuments.mockReturnValue({
        exec: jest.fn().mockResolvedValue(0),
      });
      const query = Object.assign(new ListSchoolsQueryDto(), {
        page: 2,
        limit: 5,
        sortBy: 'code',
        order: 'desc',
      });
      await expect(
        repository.listSchools(query, includeInactive),
      ).resolves.toEqual({
        data: [],
        total: 0,
      });
      expect(schoolModel.find).toHaveBeenCalledWith(filter);
      expect(schoolModel.countDocuments).toHaveBeenCalledWith(filter);
      expect(chain.sort).toHaveBeenCalledWith({ code: -1, _id: -1 });
      expect(chain.skip).toHaveBeenCalledWith(5);
      expect(chain.limit).toHaveBeenCalledWith(5);
    },
  );
});
