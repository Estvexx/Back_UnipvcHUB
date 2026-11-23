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
import { Roles } from '../auth/decorators/roles.decorator';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateSubjectDto } from '../dto/subjects/create-subject.dto';
import { ListSubjectsQueryDto } from '../dto/subjects/list-subjects-query.dto';
import { UpdateSubjectDto } from '../dto/subjects/update-subject.dto';
import { SubjectsService } from '../services/subjects.service';

@ApiTags('Subjects')
@Controller('subjects')
export class SubjectsController {
  constructor(private readonly service: SubjectsService) {}

  @Post()
  @Roles('admin', 'staff')
  @ApiOperation({ summary: 'Criar disciplina' })
  create(@Body() dto: CreateSubjectDto) {
    return this.service.createSubject(dto);
  }

  @Get()
  @Roles('user')
  @ApiOperation({ summary: 'Listar disciplinas ativas' })
  findAll(@Query() query: ListSubjectsQueryDto) {
    return this.service.listSubjects(query);
  }

  @Get('all')
  @Roles('admin')
  @ApiOperation({ summary: 'Listar todas as disciplinas' })
  findAllForAdmin(@Query() query: ListSubjectsQueryDto) {
    return this.service.listSubjects(query, true);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar disciplina ativa' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.findSubjectById(id);
  }

  @Patch(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Atualizar disciplina' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSubjectDto,
  ) {
    return this.service.updateSubject(id, dto);
  }

  @Patch(':id/restore')
  @Roles('admin')
  @ApiOperation({ summary: 'Restaurar disciplina' })
  restore(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.restoreSubject(id);
  }

  @Delete(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Desativar disciplina' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.deactivateSubject(id);
  }
}
