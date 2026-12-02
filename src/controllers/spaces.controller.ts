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
import { CreateSpaceDto } from '../dto/spaces/create-space.dto';
import { ListSpacesQueryDto } from '../dto/spaces/list-spaces-query.dto';
import { UpdateSpaceConditionsDto } from '../dto/spaces/update-space-conditions.dto';
import { UpdateSpaceDto } from '../dto/spaces/update-space.dto';
import { SpacesService } from '../services/spaces.service';

@ApiTags('Spaces')
@Controller('spaces')
@Roles('user', 'staff', 'admin')
export class SpacesController {
  constructor(private readonly service: SpacesService) {}

  @Post()
  @Roles('staff', 'admin')
  @ApiOperation({ summary: 'Criar espaço' })
  create(@Body() dto: CreateSpaceDto) {
    return this.service.createSpace(dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar espaços ativos' })
  list(@Query() query: ListSpacesQueryDto) {
    return this.service.listSpaces(query);
  }

  @Get('all')
  @Roles('staff', 'admin')
  @ApiOperation({ summary: 'Listar espaços ativos e desativados' })
  listAll(@Query() query: ListSpacesQueryDto) {
    return this.service.listSpaces(query, true);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar espaço ativo e condições de hoje' })
  findOne(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.findSpaceById(id);
  }

  @Patch(':id')
  @Roles('staff', 'admin')
  @ApiOperation({ summary: 'Atualizar ficha de espaço' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSpaceDto,
  ) {
    return this.service.updateSpace(id, dto);
  }

  @Patch(':id/conditions')
  @ApiOperation({ summary: 'Indicar uma ou várias condições do espaço' })
  updateConditions(
    @Param('id', ParseObjectIdPipe) id: string,
    @Body() dto: UpdateSpaceConditionsDto,
  ) {
    return this.service.updateSpaceConditions(id, dto);
  }

  @Patch(':id/restore')
  @Roles('staff', 'admin')
  @ApiOperation({ summary: 'Restaurar espaço sem condições anteriores' })
  restore(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.restoreSpace(id);
  }

  @Delete(':id')
  @Roles('staff', 'admin')
  @ApiOperation({ summary: 'Desativar espaço' })
  deactivate(@Param('id', ParseObjectIdPipe) id: string) {
    return this.service.deactivateSpace(id);
  }
}
