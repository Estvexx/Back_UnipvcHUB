import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import type { JWTPayload } from 'jose';
import { Model, mongo } from 'mongoose';
import { getClientRoles } from '../auth/client-roles';
import { CreateUserProfileDto } from '../dto/users/create-user-profile.dto';
import { UpdateUserProfileDto } from '../dto/users/update-user-profile.dto';
import { Course } from '../models/course.schema';
import { School } from '../models/school.schema';
import { User, UserDocument } from '../models/user.schema';

@Injectable()
export class UsersService {
  private readonly audience: string;

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    @InjectModel(Course.name) private readonly courseModel: Model<Course>,
    @InjectModel(School.name) private readonly schoolModel: Model<School>,
    config: ConfigService,
  ) {
    this.audience = config.getOrThrow<string>('KEYCLOAK_AUDIENCE');
  }

  private getKeycloakId(payload: JWTPayload): string {
    if (typeof payload.sub !== 'string' || !payload.sub.trim()) {
      throw new UnauthorizedException(
        'O token não contém uma identidade válida.',
      );
    }
    return payload.sub;
  }

  private getKeycloakIdentity(payload: JWTPayload) {
    const keycloakId = this.getKeycloakId(payload);
    const username = payload.preferred_username;
    const email = payload.email;
    if (
      typeof username !== 'string' ||
      !username.trim() ||
      typeof email !== 'string' ||
      !email.trim()
    ) {
      throw new UnauthorizedException(
        'O token não contém os dados de identidade necessários.',
      );
    }
    return { keycloakId, username: username.trim(), email: email.trim() };
  }

  isStaffOrAdmin(payload: JWTPayload): boolean {
    const roles = getClientRoles(payload, this.audience);
    return roles.includes('staff') || roles.includes('admin');
  }

  private async findByKeycloakIdentity(
    payload: JWTPayload,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findOne({ keycloakId: this.getKeycloakId(payload) })
      .exec();
  }

  async ensureStaffProfile(payload: JWTPayload): Promise<UserDocument> {
    const existing = await this.findByKeycloakIdentity(payload);
    if (existing) return existing;
    const identity = this.getKeycloakIdentity(payload);
    try {
      return await this.userModel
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
        const user = await this.findByKeycloakIdentity(payload);
        if (user) return user;
      }
      throw error;
    }
  }

  async getOwnProfile(payload: JWTPayload): Promise<UserDocument> {
    const user = await this.findByKeycloakIdentity(payload);
    if (!user) throw new NotFoundException('Perfil não encontrado.');
    return user;
  }

  async ensureCompleteStudentProfile(payload: JWTPayload): Promise<void> {
    const profile = await this.findByKeycloakIdentity(payload);
    if (
      !profile?.courseId ||
      !Number.isInteger(profile.academicYear) ||
      profile.academicYear! < 1 ||
      profile.academicYear! > 6 ||
      typeof profile.isErasmus !== 'boolean'
    ) {
      throw new ForbiddenException('Completa o teu perfil para continuar.');
    }
  }

  private async ensureCourseIsActive(id: string): Promise<void> {
    const course = await this.courseModel.findById(id).exec();
    if (!course) throw new NotFoundException('Curso não encontrado.');
    if (!course.active) throw new ConflictException('O curso está inativo.');
    const school = await this.schoolModel.findById(course.schoolId).exec();
    if (!school) throw new NotFoundException('Polo não encontrado.');
    if (!school.active) throw new ConflictException('O polo está inativo.');
  }

  private ensureStudent(payload: JWTPayload): void {
    if (this.isStaffOrAdmin(payload)) {
      throw new ForbiddenException('Esta operação é apenas para estudantes.');
    }
  }

  async createOwnProfile(
    payload: JWTPayload,
    dto: CreateUserProfileDto,
  ): Promise<UserDocument> {
    this.ensureStudent(payload);
    const identity = this.getKeycloakIdentity(payload);
    if (await this.findByKeycloakIdentity(payload))
      throw new ConflictException('O perfil já existe.');
    await this.ensureCourseIsActive(dto.courseId);
    return this.userModel.create({ ...identity, ...dto });
  }

  async updateOwnProfile(
    payload: JWTPayload,
    dto: UpdateUserProfileDto,
  ): Promise<UserDocument> {
    this.ensureStudent(payload);
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    if (dto.courseId !== undefined)
      await this.ensureCourseIsActive(dto.courseId);
    const user = await this.userModel
      .findOneAndUpdate(
        { keycloakId: this.getKeycloakId(payload) },
        { $set: dto },
        { new: true, runValidators: true },
      )
      .exec();
    if (!user) throw new NotFoundException('Perfil não encontrado.');
    return user;
  }
}
