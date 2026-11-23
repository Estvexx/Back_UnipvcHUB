import { Module } from '@nestjs/common';
import { UsersController } from '../controllers/users.controller';
import { ModelsModule } from '../models/models.module';
import { UsersRepository } from '../repositories/users.repository';
import { UsersService } from '../services/users.service';

@Module({
  imports: [ModelsModule],
  controllers: [UsersController],
  providers: [UsersService, UsersRepository],
  exports: [UsersService],
})
export class UsersModule {}
