import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import type { ClientSession, Model, Types } from 'mongoose';
import type { CreateSpaceDto } from '../dto/spaces/create-space.dto';
import type { ListSpacesQueryDto } from '../dto/spaces/list-spaces-query.dto';
import type { UpdateSpaceConditionsDto } from '../dto/spaces/update-space-conditions.dto';
import type { UpdateSpaceDto } from '../dto/spaces/update-space.dto';
import { CONDITION_FIELDS, Space } from '../models/space.schema';

const active = { $ne: false };

@Injectable()
export class SpacesRepository {
  constructor(@InjectModel(Space.name) private readonly spaces: Model<Space>) {}

  async createSpace(dto: CreateSpaceDto, session: ClientSession) {
    const [space] = await this.spaces.create([dto], { session });
    return space;
  }

  async listSpaces(query: ListSpacesQueryDto, includeInactive: boolean) {
    const { schoolId, type, sortBy, order, page, limit } = query;
    const filter = {
      ...(includeInactive ? {} : { active }),
      ...(schoolId && { schoolId }),
      ...(type && { type }),
    };
    const direction = order === 'asc' ? 1 : -1;
    const [data, total] = await Promise.all([
      this.spaces
        .find(filter)
        .collation({ locale: 'pt', strength: 2 })
        .sort({ [sortBy]: direction, _id: direction })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.spaces.countDocuments(filter).exec(),
    ]);
    return { data, total };
  }

  findActiveSpaceById(id: string) {
    return this.spaces.findOne({ _id: id, active }).exec();
  }

  findInactiveSpaceById(id: string, session: ClientSession) {
    return this.spaces
      .findOne({ _id: id, active: false })
      .session(session)
      .exec();
  }

  updateActiveSpace(id: string, dto: UpdateSpaceDto) {
    return this.spaces
      .findOneAndUpdate(
        { _id: id, active },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
  }

  updateSpaceConditions(id: string, dto: UpdateSpaceConditionsDto) {
    const dates = Object.fromEntries(
      CONDITION_FIELDS.filter((field) => dto[field] !== undefined).map(
        (field) => [`reportedAt.${field}`, true],
      ),
    );
    return this.spaces
      .findOneAndUpdate(
        { _id: id, active },
        { $set: dto, $currentDate: dates },
        { new: true, runValidators: true },
      )
      .exec();
  }

  deactivateSpace(id: string) {
    return this.spaces
      .findOneAndUpdate(
        { _id: id, active },
        { $set: { active: false } },
        { new: true, runValidators: true },
      )
      .exec();
  }

  deactivateSpacesBySchool(schoolId: Types.ObjectId, session: ClientSession) {
    return this.spaces
      .updateMany(
        { schoolId, active },
        { $set: { active: false } },
        { session },
      )
      .exec();
  }

  restoreSpace(id: string, session: ClientSession) {
    const unset = Object.fromEntries(
      [...CONDITION_FIELDS, 'reportedAt'].map((key) => [key, 1]),
    );
    return this.spaces
      .findOneAndUpdate(
        { _id: id, active: false },
        { $set: { active: true }, $unset: unset },
        { new: true, runValidators: true, session },
      )
      .exec();
  }
}
