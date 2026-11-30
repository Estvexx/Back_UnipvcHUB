import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsString,
  ValidateIf,
} from 'class-validator';
import { SPACE_TYPES } from '../../models/space.schema';

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

export class CreateSpaceDto {
  @ApiProperty({ example: 'Biblioteca Central' })
  @Transform(trim)
  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  readonly name!: string;

  @ApiProperty({
    description: 'Identificador de um polo existente.',
    example: '',
  })
  @IsMongoId({ message: 'O identificador do polo é inválido.' })
  readonly schoolId!: string;

  @ApiProperty({ enum: SPACE_TYPES, example: 'library' })
  @IsIn(SPACE_TYPES, { message: 'O tipo de espaço é inválido.' })
  readonly type!: (typeof SPACE_TYPES)[number];

  @ApiPropertyOptional({ example: 'Bloco A' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trim)
  @IsString({ message: 'O edifício deve ser um texto.' })
  @IsNotEmpty({ message: 'O edifício não pode estar vazio.' })
  readonly building?: string;

  @ApiPropertyOptional({ example: 0 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt({ message: 'O piso deve ser um número inteiro.' })
  readonly floor?: number;

  @ApiPropertyOptional({ example: '/images/biblioteca.jpg' })
  @ValidateIf((_, value) => value !== undefined)
  @Transform(trim)
  @IsString({ message: 'O caminho da imagem deve ser um texto.' })
  @IsNotEmpty({ message: 'O caminho da imagem não pode estar vazio.' })
  readonly imagePath?: string;
}
