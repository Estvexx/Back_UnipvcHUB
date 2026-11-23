import { Module } from '@nestjs/common';
import { ModelsModule } from '../models/models.module';
import { CoursesRepository } from '../repositories/courses.repository';
import { NotesRepository } from '../repositories/notes.repository';
import { SchoolsRepository } from '../repositories/schools.repository';
import { SubjectsRepository } from '../repositories/subjects.repository';
import { UsersRepository } from '../repositories/users.repository';

@Module({
  imports: [ModelsModule],
  providers: [
    CoursesRepository,
    NotesRepository,
    SchoolsRepository,
    SubjectsRepository,
    UsersRepository,
  ],
  exports: [
    CoursesRepository,
    NotesRepository,
    SchoolsRepository,
    SubjectsRepository,
    UsersRepository,
  ],
})
export class RepositoriesModule {}
