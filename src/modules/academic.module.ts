import { Module } from '@nestjs/common';
import { NoteFilesInterceptor } from '../common/interceptors/note-files.interceptor';
import { CoursesController } from '../controllers/courses.controller';
import { NotesController } from '../controllers/notes.controller';
import { SchoolsController } from '../controllers/schools.controller';
import { SubjectsController } from '../controllers/subjects.controller';
import { ModelsModule } from '../models/models.module';
import { CoursesRepository } from '../repositories/courses.repository';
import { NotesRepository } from '../repositories/notes.repository';
import { SchoolsRepository } from '../repositories/schools.repository';
import { SubjectsRepository } from '../repositories/subjects.repository';
import { CoursesService } from '../services/courses.service';
import { NoteFilesService } from '../services/note-files.service';
import { NotesService } from '../services/notes.service';
import { SchoolsService } from '../services/schools.service';
import { SubjectsService } from '../services/subjects.service';
import { UsersModule } from './users.module';

@Module({
  imports: [ModelsModule, UsersModule],
  controllers: [
    SchoolsController,
    CoursesController,
    SubjectsController,
    NotesController,
  ],
  providers: [
    SchoolsService,
    SchoolsRepository,
    CoursesRepository,
    SubjectsRepository,
    NotesRepository,
    CoursesService,
    SubjectsService,
    NotesService,
    NoteFilesService,
    NoteFilesInterceptor,
  ],
  exports: [SchoolsService, CoursesService, SubjectsService],
})
export class AcademicModule {}
