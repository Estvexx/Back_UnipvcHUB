import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UnauthorizedException,
} from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { AuthenticatedRequest } from '../auth/guards/authentication.guard';
import { ParseObjectIdPipe } from '../common/pipes/parse-object-id.pipe';
import { CreateNoteRequestDto } from '../dto/note-requests/create-note-request.dto';
import { ListNoteRequestsQueryDto } from '../dto/note-requests/list-note-requests-query.dto';
import { UpdateNoteRequestDto } from '../dto/note-requests/update-note-request.dto';
import { NoteRequestsService } from '../services/note-requests.service';

@ApiTags('Note requests')
@Controller('note-requests')
export class NoteRequestsController {
  constructor(private readonly requests: NoteRequestsService) {}

  private payload(request: AuthenticatedRequest) {
    if (!request.user)
      throw new UnauthorizedException('É necessário iniciar sessão.');
    return request.user;
  }

  @Post()
  @ApiOperation({ summary: 'Criar pedido de apontamentos' })
  create(
    @Req() request: AuthenticatedRequest,
    @Body() dto: CreateNoteRequestDto,
  ) {
    return this.requests.createNoteRequest(this.payload(request), dto);
  }

  @Get()
  @ApiOperation({ summary: 'Listar pedidos de apontamentos ativos' })
  list(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListNoteRequestsQueryDto,
  ) {
    return this.requests.listNoteRequests(this.payload(request), query, false);
  }

  @Get('me')
  @ApiOperation({ summary: 'Listar os próprios pedidos ativos' })
  listMine(
    @Req() request: AuthenticatedRequest,
    @Query() query: ListNoteRequestsQueryDto,
  ) {
    return this.requests.listNoteRequests(this.payload(request), query, true);
  }

  @Get(':id')
  @ApiOperation({ summary: 'Consultar pedido de apontamentos' })
  find(@Param('id', ParseObjectIdPipe) id: string) {
    return this.requests.findNoteRequest(id);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Editar pedido de apontamentos' })
  update(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
    @Body() dto: UpdateNoteRequestDto,
  ) {
    return this.requests.updateNoteRequest(id, this.payload(request), dto);
  }

  @Delete(':id')
  @HttpCode(204)
  @ApiOperation({ summary: 'Desativar pedido de apontamentos' })
  deactivate(
    @Param('id', ParseObjectIdPipe) id: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.requests.deactivateNoteRequest(id, this.payload(request));
  }

  @Get(':id/notes')
  @ApiOperation({ summary: 'Listar apontamentos associados ao pedido' })
  listNotes(
    @Param('id', ParseObjectIdPipe) id: string,
    @Query() query: ListNoteRequestsQueryDto,
  ) {
    return this.requests.listRequestNotes(id, query);
  }

  @Post(':id/notes/:noteId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Associar apontamento a um pedido' })
  associate(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('noteId', ParseObjectIdPipe) noteId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.requests.associateRequestNote(
      id,
      noteId,
      this.payload(request),
    );
  }

  @Delete(':id/notes/:noteId')
  @HttpCode(204)
  @ApiOperation({ summary: 'Retirar associação de um apontamento ao pedido' })
  removeAssociation(
    @Param('id', ParseObjectIdPipe) id: string,
    @Param('noteId', ParseObjectIdPipe) noteId: string,
    @Req() request: AuthenticatedRequest,
  ) {
    return this.requests.removeRequestNote(id, noteId, this.payload(request));
  }
}
