import { Module } from '@nestjs/common';

import { ModelsModule } from '../models/models.module';
import { SchoolsController } from '../controllers/schools.controller';
import { SchoolsService } from '../services/schools.service';

@Module({
  imports: [ModelsModule],
  controllers: [SchoolsController],
  providers: [SchoolsService],
  exports: [SchoolsService],
})
export class AcademicModule {}
