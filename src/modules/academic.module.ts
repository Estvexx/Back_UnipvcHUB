import { Module } from '@nestjs/common';

import { ModelsModule } from '../models/models.module';
import { SchoolsController } from '../controllers/schools.controller';
import { SchoolsService } from '../services/schools.service';
import { CoursesController } from '../controllers/courses.controller';
import { SubjectsController } from '../controllers/subjects.controller';
import { CoursesService } from '../services/courses.service';
import { SubjectsService } from '../services/subjects.service';
import { NotesController } from '../controllers/notes.controller';
import { NotesService } from '../services/notes.service';
import { NoteFilesService } from '../services/note-files.service';
import { NoteFilesInterceptor } from '../common/interceptors/note-files.interceptor';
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
    CoursesService,
    SubjectsService,
    NotesService,
    NoteFilesService,
    NoteFilesInterceptor,
  ],
  exports: [SchoolsService, CoursesService, SubjectsService],
})
export class AcademicModule {}
