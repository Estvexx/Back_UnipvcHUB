import { OmitType } from '@nestjs/swagger';
import { CreateNoteDto } from '../notes/create-note.dto';

export class CreateNoteRequestDto extends OmitType(CreateNoteDto, [
  'requestId',
] as const) {}
