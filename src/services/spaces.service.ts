import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectConnection } from '@nestjs/mongoose';
import type { ClientSession, Connection } from 'mongoose';
import { createPaginatedResponse } from '../common/pagination/create-paginated-response';
import { lisbonDay } from '../common/time/lisbon-day';
import type { CreateSpaceDto } from '../dto/spaces/create-space.dto';
import type { ListSpacesQueryDto } from '../dto/spaces/list-spaces-query.dto';
import type { UpdateSpaceConditionsDto } from '../dto/spaces/update-space-conditions.dto';
import type { UpdateSpaceDto } from '../dto/spaces/update-space.dto';
import { CONDITION_FIELDS, type SpaceDocument } from '../models/space.schema';
import { SpacesGateway } from '../modules/spaces.gateway';
import { SchoolsRepository } from '../repositories/schools.repository';
import { SpacesRepository } from '../repositories/spaces.repository';

function presentSpace(space: SpaceDocument | null, today = lisbonDay()) {
  if (!space) throw new NotFoundException('Espaço não encontrado.');
  const { __v, reportedAt, ...data } = space.toObject();
  const dates: Record<string, Date | null> = {};
  const conditions: Record<string, string | number | null> = {};
  for (const field of CONDITION_FIELDS) {
    const date = reportedAt?.[field];
    const current = date && lisbonDay(date) === today && data[field] != null;
    dates[field] = current ? date : null;
    conditions[field] = current ? data[field]! : null;
  }
  return { ...data, ...conditions, reportedAt: dates };
}

@Injectable()
export class SpacesService {
  constructor(
    private readonly spaces: SpacesRepository,
    private readonly schools: SchoolsRepository,
    private readonly gateway: SpacesGateway,
    @InjectConnection() private readonly connection: Connection,
  ) {}

  private async lockActiveSchool(id: string, session: ClientSession) {
    if (!(await this.schools.lockActiveSchoolForSpace(id, session)))
      throw new NotFoundException('Polo não encontrado.');
  }

  async createSpace(dto: CreateSpaceDto) {
    return this.connection.transaction(async (session) => {
      await this.lockActiveSchool(dto.schoolId, session);
      return presentSpace(await this.spaces.createSpace(dto, session));
    });
  }

  async listSpaces(query: ListSpacesQueryDto, includeInactive = false) {
    const { data, total } = await this.spaces.listSpaces(
      query,
      includeInactive,
    );
    const today = lisbonDay();
    return createPaginatedResponse(
      data.map((space) => presentSpace(space, today)),
      total,
      query,
    );
  }

  async findSpaceById(id: string) {
    return presentSpace(await this.spaces.findActiveSpaceById(id));
  }

  async updateSpace(id: string, dto: UpdateSpaceDto) {
    if (!Object.values(dto).some((value) => value !== undefined))
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    return presentSpace(await this.spaces.updateActiveSpace(id, dto));
  }

  async updateSpaceConditions(id: string, dto: UpdateSpaceConditionsDto) {
    if (!CONDITION_FIELDS.some((field) => dto[field] !== undefined))
      throw new BadRequestException('Indica pelo menos uma condição.');
    const space = presentSpace(
      await this.spaces.updateSpaceConditions(id, dto),
    );
    await this.gateway.notifySpaceConditionsChanged(id);
    return space;
  }

  async deactivateSpace(id: string) {
    return presentSpace(await this.spaces.deactivateSpace(id));
  }

  async restoreSpace(id: string) {
    return this.connection.transaction(async (session) => {
      const space = await this.spaces.findInactiveSpaceById(id, session);
      if (!space) throw new NotFoundException('Espaço não encontrado.');
      await this.lockActiveSchool(space.schoolId.toString(), session);
      return presentSpace(await this.spaces.restoreSpace(id, session));
    });
  }
}
