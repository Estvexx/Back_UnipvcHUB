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

import { SchoolsService } from '../services/schools.service';
import { CreateSchoolDto } from '../dto/schools/create-school.dto';
import { UpdateSchoolDto } from '../dto/schools/update-school.dto';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { ListSchoolsQueryDto } from '../dto/schools/list-schools-query.dto';

@ApiTags('Schools')
@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Post()
  @ApiOperation({ summary: 'Criar uma escola' })
  create(@Body() dto: CreateSchoolDto) {
    return this.schoolsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar escolas ativas com paginação' })
  findAll(@Query() query: ListSchoolsQueryDto) {
    return this.schoolsService.findAll(query);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar uma escola' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.schoolsService.findOne(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Atualizar uma escola' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSchoolDto,
  ) {
    return this.schoolsService.update(id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Desativar uma escola' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.schoolsService.remove(id);
  }

  @Patch(':id/restore')
  @ApiOperation({ summary: 'Reativar uma escola' })
  restore(@Param('id', ParseObjectIdPipe) id: string) {
    return this.schoolsService.restore(id);
  }
}
