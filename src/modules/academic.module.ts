import { Module } from '@nestjs/common';

import { ModelsModule } from '../models/models.module';
import { SchoolsController } from '../controllers/schools.controller';
import { SchoolsService } from '../services/schools.service';
import { CoursesController } from '../controllers/courses.controller';
import { SubjectsController } from '../controllers/subjects.controller';
import { CoursesService } from '../services/courses.service';
import { SubjectsService } from '../services/subjects.service';

@Module({
  imports: [ModelsModule],
  controllers: [SchoolsController, CoursesController, SubjectsController],
  providers: [SchoolsService, CoursesService, SubjectsService],
  exports: [SchoolsService, CoursesService, SubjectsService],
})
export class AcademicModule {}
