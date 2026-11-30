import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, mongo } from 'mongoose';
import type { CreateUserProfileDto } from '../dto/users/create-user-profile.dto';
import type { UpdateUserProfileDto } from '../dto/users/update-user-profile.dto';
import { User } from '../models/user.schema';

type Identity = { keycloakId: string; username: string; email: string };

@Injectable()
export class UsersRepository {
  constructor(@InjectModel(User.name) private readonly users: Model<User>) {}

  findUserByKeycloakId(keycloakId: string) {
    return this.users.findOne({ keycloakId }).exec();
  }

  findUserDisplayNameById(id: string) {
    return this.users.findById(id).select('username').lean().exec();
  }

  async ensureStaffProfile(identity: Identity) {
    try {
      return await this.users
        .findOneAndUpdate(
          { keycloakId: identity.keycloakId },
          { $setOnInsert: identity },
          {
            upsert: true,
            new: true,
            runValidators: true,
            setDefaultsOnInsert: true,
          },
        )
        .exec();
    } catch (error) {
      if (error instanceof mongo.MongoServerError && error.code === 11000) {
        const user = await this.findUserByKeycloakId(identity.keycloakId);
        if (user) return user;
      }
      throw error;
    }
  }

  createUserProfile(identity: Identity, dto: CreateUserProfileDto) {
    return this.users.create({ ...identity, ...dto });
  }

  updateUserByKeycloakId(keycloakId: string, dto: UpdateUserProfileDto) {
    return this.users
      .findOneAndUpdate(
        { keycloakId },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }
}
