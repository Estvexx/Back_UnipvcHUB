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
import { Roles } from '../auth/decorators/roles.decorator';

@ApiTags('Schools')
@Controller('schools')
export class SchoolsController {
  constructor(private readonly schoolsService: SchoolsService) {}

  @Post()
  @Roles('admin', 'staff')
  @ApiOperation({ summary: 'Criar polo da Unipvc' })
  create(@Body() dto: CreateSchoolDto) {
    return this.schoolsService.create(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar polos ativas com paginação' })
  findAll(@Query() query: ListSchoolsQueryDto) {
    return this.schoolsService.findAll(query);
  }

  @Get('inactive')
  @Roles('admin')
  @ApiOperation({ summary: 'Listar polos inativos com paginação' })
  findInactive(@Query() query: ListSchoolsQueryDto) {
    return this.schoolsService.findAll(query, false);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar um polo' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.schoolsService.findOne(id);
  }

  @Patch(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Atualizar um polo' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSchoolDto,
  ) {
    return this.schoolsService.update(id, dto);
  }

  @Delete(':id')
  @Roles('admin')
  @ApiOperation({ summary: 'Desativar um polo' })
  remove(@Param('id', ParseObjectIdPipe) id: string) {
    return this.schoolsService.remove(id);
  }

  @Patch(':id/restore')
  @Roles('admin')
  @ApiOperation({ summary: 'Reativar um polo' })
  restore(@Param('id', ParseObjectIdPipe) id: string) {
    return this.schoolsService.restore(id);
  }
}
