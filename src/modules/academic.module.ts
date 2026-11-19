import { Module } from '@nestjs/common';

import { ModelsModule } from '../models/models.module';
import { SchoolsController } from '../controllers/schools.controller';
import { SchoolsService } from '../services/schools.service';
import { CoursesController } from '../controllers/courses.controller';
import { CoursesService } from '../services/courses.service';

@Module({
  imports: [ModelsModule],
  controllers: [SchoolsController, CoursesController],
  providers: [SchoolsService, CoursesService],
  exports: [SchoolsService, CoursesService],
})
export class AcademicModule {}
