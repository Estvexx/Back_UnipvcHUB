import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { AllowIncompleteProfile } from '../auth/decorators/allow-incomplete-profile.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateCourseDto } from '../dto/courses/create-course.dto';
import { ListCoursesQueryDto } from '../dto/courses/list-courses-query.dto';
import { UpdateCourseDto } from '../dto/courses/update-course.dto';
import { CoursesService } from '../services/courses.service';

@ApiTags('Courses')
@Controller('courses')
export class CoursesController {
  constructor(private readonly service: CoursesService) {}

  @Post()
  @Roles('admin', 'staff')
  @ApiOperation({ summary: 'Criar curso' })
  create(@Body() dto: CreateCourseDto) {
    return this.service.createCourse(dto);
  }

  @Get()
  @AllowIncompleteProfile()
  @ApiOperation({ summary: 'Listar cursos ativos' })
  findAll(@Query() query: ListCoursesQueryDto) {
    return this.service.listCourses(query);
  }

  @Get('all')
  @Roles('admin')
  @ApiOperation({ summary: 'Listar todos os cursos' })
  findAllForAdmin(@Query() query: ListCoursesQueryDto) {
    return this.service.listCourses(query, true);
  }

  @Get(':id')
  @AllowIncompleteProfile()
  @ApiOperation({ summary: 'Consultar curso ativo' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.findCourseById(id);
  }

  @Patch(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Atualizar curso' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateCourseDto,
  ) {
    return this.service.updateCourse(id, dto);
  }

  @Patch(':id/restore')
  @Roles('admin')
  @ApiOperation({ summary: 'Restaurar curso' })
  restore(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.restoreCourse(id);
  }

  @Delete(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Desativar curso e disciplinas' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.deactivateCourse(id);
  }
}
