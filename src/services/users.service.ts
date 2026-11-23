import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { JWTPayload } from 'jose';
import { getClientRoles } from '../auth/client-roles';
import type { CreateUserProfileDto } from '../dto/users/create-user-profile.dto';
import type { UpdateUserProfileDto } from '../dto/users/update-user-profile.dto';
import { UsersRepository } from '../repositories/users.repository';
import { CoursesRepository } from '../repositories/courses.repository';
import { SchoolsRepository } from '../repositories/schools.repository';

@Injectable()
export class UsersService {
  private readonly audience: string;

  constructor(
    private readonly usersRepository: UsersRepository,
    config: ConfigService,
    private readonly coursesRepository: CoursesRepository,
    private readonly schoolsRepository: SchoolsRepository,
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

  private async findByKeycloakIdentity(payload: JWTPayload) {
    return this.usersRepository.findUserByKeycloakId(this.getKeycloakId(payload));
  }

  async ensureStaffProfile(payload: JWTPayload) {
    const existing = await this.findByKeycloakIdentity(payload);
    if (existing) return existing;
    const identity = this.getKeycloakIdentity(payload);
    return this.usersRepository.ensureStaffProfile(identity);
  }

  async getOwnProfile(payload: JWTPayload) {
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

  private async validateCourseAndSchoolAreActive(id: string): Promise<void> {
    const course = await this.coursesRepository.findCourseById(id);
    if (!course?.active)
      throw new NotFoundException('Curso não encontrado.');
    if (
      !(await this.schoolsRepository.isSchoolActive(course.schoolId.toString()))
    )
      throw new NotFoundException('Polo não encontrado.');
  }

  private ensureStudent(payload: JWTPayload): void {
    if (this.isStaffOrAdmin(payload)) {
      throw new ForbiddenException('Esta operação é apenas para estudantes.');
    }
  }

  async createOwnProfile(payload: JWTPayload, dto: CreateUserProfileDto) {
    this.ensureStudent(payload);
    const identity = this.getKeycloakIdentity(payload);
    if (await this.findByKeycloakIdentity(payload))
      throw new ConflictException('O perfil já existe.');
    await this.validateCourseAndSchoolAreActive(dto.courseId);
    return this.usersRepository.createUserProfile(identity, dto);
  }

  async updateOwnProfile(payload: JWTPayload, dto: UpdateUserProfileDto) {
    this.ensureStudent(payload);
    if (!Object.keys(dto).length)
      throw new BadRequestException(
        'Indica pelo menos um campo para atualizar.',
      );
    if (dto.courseId !== undefined)
      await this.validateCourseAndSchoolAreActive(dto.courseId);
    const user = await this.usersRepository.updateUserByKeycloakId(
      this.getKeycloakId(payload),
      dto,
    );
    if (!user) throw new NotFoundException('Perfil não encontrado.');
    return user;
  }
}
