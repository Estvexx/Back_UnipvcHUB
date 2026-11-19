import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsMongoId, IsOptional } from 'class-validator';
import { ListSchoolsQueryDto } from '../schools/list-schools-query.dto';

export class ListCoursesQueryDto extends ListSchoolsQueryDto {
  @ApiPropertyOptional({ description: 'Filtrar por polo' })
  @IsOptional()
  @IsMongoId({ message: 'O identificador do polo é inválido.' })
  readonly schoolId?: string;
}
