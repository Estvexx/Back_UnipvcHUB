import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, Max, Min } from 'class-validator';

export class ListSchoolsQueryDto {
  @ApiPropertyOptional({
    description: 'Número da página',
    default: 1,
    minimum: 1,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro.' })
  @Min(1, { message: 'A página deve ser igual ou superior a 1.' })
  readonly page: number = 1;

  @ApiPropertyOptional({
    description: 'Quantidade de escolas por página',
    default: 10,
    minimum: 1,
    maximum: 100,
  })
  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'O limite deve ser um número inteiro.' })
  @Min(1, { message: 'O limite deve ser igual ou superior a 1.' })
  @Max(100, { message: 'O limite máximo é 100.' })
  readonly limit: number = 10;

  @ApiPropertyOptional({
    description: 'Campo utilizado para ordenar',
    enum: ['name', 'code', 'created_at', 'updated_at'],
    default: 'name',
  })
  @IsOptional()
  @IsIn(['name', 'code', 'created_at', 'updated_at'], {
    message: 'Ordena por name, code, created_at ou updated_at.',
  })
  readonly sortBy: 'name' | 'code' | 'created_at' | 'updated_at' = 'name';

  @ApiPropertyOptional({
    description: 'Sentido da ordenação',
    enum: ['asc', 'desc'],
    default: 'asc',
  })
  @IsOptional()
  @IsIn(['asc', 'desc'], {
    message: 'A ordem deve ser asc ou desc.',
  })
  readonly order: 'asc' | 'desc' = 'asc';
}
