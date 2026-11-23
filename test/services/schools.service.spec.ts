import { NotFoundException } from '@nestjs/common';
import { type Connection, type Model, Types } from 'mongoose';
import { ListSchoolsQueryDto } from '../../src/dto/schools/list-schools-query.dto';
import type { Course } from '../../src/models/course.schema';
import type { Note } from '../../src/models/note.schema';
import type { School } from '../../src/models/school.schema';
import type { Space } from '../../src/models/space.schema';
import type { Subject } from '../../src/models/subject.schema';
import { SchoolsService } from '../../src/services/schools.service';

describe('SchoolsService', () => {
  const id = new Types.ObjectId();
  const courseId = new Types.ObjectId();
  const exec = (value: unknown) => ({
    exec: jest.fn().mockResolvedValue(value),
  });
  let service: SchoolsService;
  let school: {
    findOneAndUpdate: jest.Mock;
    find: jest.Mock;
    countDocuments: jest.Mock;
  };
  let course: { find: jest.Mock; updateMany: jest.Mock };
  let subject: { find: jest.Mock; updateMany: jest.Mock };
  let note: { updateMany: jest.Mock };
  let space: { updateMany: jest.Mock };
  let session: { withTransaction: jest.Mock; endSession: jest.Mock };

  beforeEach(() => {
    session = {
      withTransaction: jest.fn((callback: () => Promise<unknown>) =>
        callback(),
      ),
      endSession: jest.fn().mockResolvedValue(undefined),
    };
    school = {
      findOneAndUpdate: jest.fn().mockReturnValue(exec({ _id: id })),
      find: jest.fn(),
      countDocuments: jest.fn(),
    };
    course = {
      find: jest.fn().mockReturnValue({
        select: () => ({
          session: () => ({ lean: () => exec([{ _id: courseId }]) }),
        }),
      }),
      updateMany: jest.fn().mockReturnValue(exec({})),
    };
    subject = {
      find: jest.fn().mockReturnValue({
        select: () => ({ session: () => ({ lean: () => exec([]) }) }),
      }),
      updateMany: jest.fn().mockReturnValue(exec({})),
    };
    note = { updateMany: jest.fn().mockReturnValue(exec({})) };
    space = { updateMany: jest.fn().mockReturnValue(exec({})) };
    service = new SchoolsService(
      school as unknown as Model<School>,
      course as unknown as Model<Course>,
      subject as unknown as Model<Subject>,
      space as unknown as Model<Space>,
      note as unknown as Model<Note>,
      {
        startSession: jest.fn().mockResolvedValue(session),
      } as unknown as Connection,
    );
  });

  it('desativa os descendentes ativos na mesma transação', async () => {
    await service.remove(id.toString());
    const changes = { $set: { active: false } };
    expect(course.find).toHaveBeenCalledWith({ schoolId: id, active: true });
    expect(subject.updateMany).toHaveBeenCalledWith(
      { courseId: { $in: [courseId] }, active: true },
      changes,
      { session },
    );
    expect(course.updateMany).toHaveBeenCalledWith(
      { schoolId: id, active: true },
      changes,
      { session },
    );
    expect(space.updateMany).toHaveBeenCalledWith(
      { schoolId: id, active: { $ne: false } },
      changes,
      { session },
    );
    expect(session.endSession).toHaveBeenCalled();
  });

  it('restaura apenas o polo, mantendo os descendentes inativos', async () => {
    await service.restore(id.toString());
    expect(school.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: id.toString(), active: false },
      { $set: { active: true } },
      { new: true, runValidators: true },
    );
    for (const model of [course, subject, space]) {
      expect(model.updateMany).not.toHaveBeenCalled();
    }
    expect(session.withTransaction).not.toHaveBeenCalled();
  });

  it('rejeita o restauro de um polo inexistente ou ativo', async () => {
    school.findOneAndUpdate.mockReturnValue(exec(null));
    await expect(service.restore(id.toString())).rejects.toBeInstanceOf(
      NotFoundException,
    );
  });

  it('não altera descendentes quando o polo não existe', async () => {
    school.findOneAndUpdate.mockReturnValue(exec(null));
    await expect(service.remove(id.toString())).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(course.updateMany).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });

  it('propaga falhas e termina a sessão', async () => {
    subject.updateMany.mockReturnValue({
      exec: jest.fn().mockRejectedValue(new Error('falha')),
    });
    await expect(service.remove(id.toString())).rejects.toThrow('falha');
    expect(course.updateMany).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });

  it.each([
    [false, { active: true }],
    [true, {}],
  ])(
    'usa o filtro adequado na listagem (inclui inativos: %s)',
    async (includeInactive, filter) => {
      const chain = {
        sort: jest.fn(),
        skip: jest.fn(),
        limit: jest.fn(),
        exec: jest.fn().mockResolvedValue([]),
      };
      chain.sort.mockReturnValue(chain);
      chain.skip.mockReturnValue(chain);
      chain.limit.mockReturnValue(chain);
      school.find.mockReturnValue(chain);
      school.countDocuments.mockReturnValue(exec(0));
      await service.findAll(new ListSchoolsQueryDto(), includeInactive);
      expect(school.find).toHaveBeenCalledWith(filter);
      expect(school.countDocuments).toHaveBeenCalledWith(filter);
    },
  );
});
