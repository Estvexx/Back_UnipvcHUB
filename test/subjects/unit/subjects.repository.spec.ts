import type { ClientSession, Model } from 'mongoose';
import type { Subject } from '../../../src/models/subject.schema';
import { SubjectsRepository } from '../../../src/repositories/subjects.repository';

describe('SubjectsRepository — desativação', () => {
  it('desativa apenas a disciplina ativa com validação e a sessão recebida', async () => {
    const subject = { active: false };
    const exec = jest.fn().mockResolvedValue(subject);
    const model = { findOneAndUpdate: jest.fn().mockReturnValue({ exec }) };
    const session = {} as ClientSession;
    const repository = new SubjectsRepository(
      model as unknown as Model<Subject>,
    );

    await expect(repository.deactivateSubject('id', session)).resolves.toEqual(
      subject,
    );
    expect(model.findOneAndUpdate).toHaveBeenCalledWith(
      { _id: 'id', active: true },
      { $set: { active: false } },
      { new: true, runValidators: true, session },
    );
  });
});
