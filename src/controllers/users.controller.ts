import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AllowIncompleteProfile } from '../auth/decorators/allow-incomplete-profile.decorator';
import type { AuthenticatedRequest } from '../auth/guards/authentication.guard';
import { CreateUserProfileDto } from '../dto/users/create-user-profile.dto';
import { UpdateUserProfileDto } from '../dto/users/update-user-profile.dto';
import { UsersService } from '../services/users.service';
import type { JWTPayload } from 'jose';

@ApiTags('Users')
@Controller('users')
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  private payload(request: AuthenticatedRequest): JWTPayload {
    if (!request.user)
      throw new UnauthorizedException('É necessário iniciar sessão.');
    return request.user;
  }

  @Get('me')
  @AllowIncompleteProfile()
  @ApiOperation({ summary: 'Consultar o próprio perfil' })
  getOwnProfile(@Req() request: AuthenticatedRequest) {
    return this.usersService.getOwnProfile(this.payload(request));
  }

  @Post('me')
  @AllowIncompleteProfile()
  @ApiOperation({ summary: 'Completar o perfil de estudante' })
  createOwnProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateUserProfileDto,
  ) {
    return this.usersService.createOwnProfile(this.payload(request), dto);
  }

  @Patch('me')
  @ApiOperation({ summary: 'Atualizar o próprio perfil de estudante' })
  updateOwnProfile(
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateUserProfileDto,
  ) {
    return this.usersService.updateOwnProfile(this.payload(request), dto);
  }
}
