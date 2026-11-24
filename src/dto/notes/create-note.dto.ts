import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsMongoId,
  IsNotEmpty,
  IsString,
  Length,
  ValidateIf,
} from 'class-validator';

export class CreateNoteDto {
  @ApiProperty({
    description: 'Título do apontamento',
    example: 'Introdução à programação',
    minLength: 7,
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O título deve ser um texto.' })
  @IsNotEmpty({ message: 'O título é obrigatório.' })
  @Length(7, 100, { message: 'O título deve ter entre 7 e 100 caracteres.' })
  readonly title!: string;

  @ApiProperty({
    description: 'Descrição do apontamento',
    example: 'Resumo da matéria.',
    minLength: 1,
    maxLength: 1000,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'A descrição deve ser um texto.' })
  @IsNotEmpty({ message: 'A descrição é obrigatória.' })
  @Length(1, 1000, {
    message: 'A descrição deve ter entre 1 e 1000 caracteres.',
  })
  readonly description!: string;

  @ApiProperty({
    description: 'Identificador da disciplina ativa',
    example: '',
  })
  @IsMongoId({ message: 'Indica um identificador de disciplina válido.' })
  readonly subjectId!: string;

  @ApiPropertyOptional({
    description: 'Identificador do pedido de apontamentos',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsMongoId({ message: 'Indica um identificador de pedido válido.' })
  readonly requestId?: string;
}
