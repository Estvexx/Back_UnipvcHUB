import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsMongoId, IsOptional, Max, Min } from 'class-validator';

export class ListNotesQueryDto {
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
    enum: ['title', 'created_at', 'updated_at'],
    default: 'created_at',
  })
  @IsOptional()
  @IsIn(['title', 'created_at', 'updated_at'], {
    message: 'Ordena por title, created_at ou updated_at.',
  })
  readonly sortBy: 'title' | 'created_at' | 'updated_at' = 'created_at';

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'], { message: 'A ordem deve ser asc ou desc.' })
  readonly order: 'asc' | 'desc' = 'desc';

  @ApiPropertyOptional({ description: 'Filtrar por disciplina' })
  @IsOptional()
  @IsMongoId({ message: 'O identificador da disciplina é inválido.' })
  readonly subjectId?: string;

  @ApiPropertyOptional({ description: 'Filtrar por curso' })
  @IsOptional()
  @IsMongoId({ message: 'O identificador do curso é inválido.' })
  readonly courseId?: string;
}
