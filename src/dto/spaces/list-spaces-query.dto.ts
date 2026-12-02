import { ApiPropertyOptional, OmitType } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { ListCoursesQueryDto } from '../courses/list-courses-query.dto';
import { SPACE_TYPES } from '../../models/space.schema';

export class ListSpacesQueryDto extends OmitType(ListCoursesQueryDto, [
  'sortBy',
] as const) {
  @ApiPropertyOptional({ enum: SPACE_TYPES })
  @IsOptional()
  @IsIn(SPACE_TYPES, { message: 'O tipo de espaço é inválido.' })
  readonly type?: (typeof SPACE_TYPES)[number];

  @ApiPropertyOptional({
    enum: ['name', 'created_at', 'updated_at'],
    default: 'name',
  })
  @IsIn(['name', 'created_at', 'updated_at'], {
    message: 'Ordena por name, created_at ou updated_at.',
  })
  readonly sortBy: 'name' | 'created_at' | 'updated_at' = 'name';
}
