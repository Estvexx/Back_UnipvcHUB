import { Module } from '@nestjs/common';
import { UsersController } from '../controllers/users.controller';
import { ModelsModule } from '../models/models.module';
import { UsersService } from '../services/users.service';
import { RepositoriesModule } from './repositories.module';

@Module({
  imports: [ModelsModule, RepositoriesModule],
  controllers: [UsersController],
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
