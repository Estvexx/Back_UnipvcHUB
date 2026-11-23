import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, mongo } from 'mongoose';
import type { CreateUserProfileDto } from '../dto/users/create-user-profile.dto';
import type { UpdateUserProfileDto } from '../dto/users/update-user-profile.dto';
import { Course } from '../models/course.schema';
import { School } from '../models/school.schema';
import { User } from '../models/user.schema';

type Identity = { keycloakId: string; username: string; email: string };

@Injectable()
export class UsersRepository {
  constructor(
    @InjectModel(User.name) private readonly users: Model<User>,
    @InjectModel(Course.name) private readonly courses: Model<Course>,
    @InjectModel(School.name) private readonly schools: Model<School>,
  ) {}

  findByKeycloakId(keycloakId: string) {
    return this.users.findOne({ keycloakId }).exec();
  }

  findCourseById(id: string) {
    return this.courses.findById(id).exec();
  }

  findSchoolById(id: string) {
    return this.schools.findById(id).exec();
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
        const user = await this.findByKeycloakId(identity.keycloakId);
        if (user) return user;
      }
      throw error;
    }
  }

  create(identity: Identity, dto: CreateUserProfileDto) {
    return this.users.create({ ...identity, ...dto });
  }

  updateByKeycloakId(keycloakId: string, dto: UpdateUserProfileDto) {
    return this.users
      .findOneAndUpdate(
        { keycloakId },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }
}
