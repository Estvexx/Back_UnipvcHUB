import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';

export class ListSubjectsQueryDto {
  @ApiPropertyOptional({ default: 1, minimum: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro.' })
  @Min(1, { message: 'A página deve ser igual ou superior a 1.' })
  readonly page = 1;

  @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O limite deve ser um número inteiro.' })
  @Min(1, { message: 'O limite deve ser igual ou superior a 1.' })
  @Max(100, { message: 'O limite máximo é 100.' })
  readonly limit = 10;

  @ApiPropertyOptional({
    enum: ['name', 'curricularYear', 'semester', 'created_at', 'updated_at'],
    default: 'name',
  })
  @IsOptional()
  @IsIn(['name', 'curricularYear', 'semester', 'created_at', 'updated_at'], {
    message:
      'Ordena por name, curricularYear, semester, created_at ou updated_at.',
  })
  readonly sortBy:
    | 'name'
    | 'curricularYear'
    | 'semester'
    | 'created_at'
    | 'updated_at' = 'name';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'asc' })
  @IsOptional()
  @IsIn(['asc', 'desc'], { message: 'A ordem deve ser asc ou desc.' })
  readonly order: 'asc' | 'desc' = 'asc';

  @ApiPropertyOptional({ description: 'Filtrar por curso' })
  @IsOptional()
  @IsMongoId({ message: 'O identificador do curso é inválido.' })
  readonly courseId?: string;
}
