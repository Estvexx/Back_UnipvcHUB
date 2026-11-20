import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ListNotesQueryDto } from './list-notes-query.dto';

export class ListAllNotesQueryDto extends ListNotesQueryDto {
  @ApiPropertyOptional({ enum: ['published', 'unavailable'] })
  @IsOptional()
  @IsIn(['published', 'unavailable'], {
    message: 'O estado deve ser published ou unavailable.',
  })
  readonly status?: 'published' | 'unavailable';
}
