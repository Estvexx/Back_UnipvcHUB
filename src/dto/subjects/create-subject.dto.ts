import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsMongoId,
  IsNotEmpty,
  IsString,
  Length,
  Max,
  Min,
} from 'class-validator';

export class CreateSubjectDto {
  @ApiProperty({
    description: 'Nome da disciplina',
    example: 'Programação Web',
    minLength: 6,
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @Length(6, 100, { message: 'O nome deve ter entre 6 e 100 caracteres.' })
  readonly name!: string;

  @ApiProperty({
    description:
      'Identificador do curso associado; preenche com um ID existente',
    example: '',
  })
  @IsMongoId({
    message: ({ value }: { value: unknown }) =>
      value === undefined ||
      value === null ||
      (typeof value === 'string' && !value.trim())
        ? 'O curso é obrigatório.'
        : 'O identificador do curso é inválido.',
  })
  readonly courseId!: string;

  @ApiProperty({
    description: 'Ano curricular',
    example: 1,
    minimum: 1,
    maximum: 6,
  })
  @IsInt({ message: 'O ano curricular deve ser um número inteiro.' })
  @Min(1, { message: 'O ano curricular deve ser igual ou superior a 1.' })
  @Max(6, { message: 'O ano curricular deve ser igual ou inferior a 6.' })
  readonly curricularYear!: number;

  @ApiProperty({ description: 'Semestre', enum: [1, 2], example: 1 })
  @IsInt({ message: 'O semestre deve ser um número inteiro.' })
  @IsIn([1, 2], { message: 'O semestre deve ser 1 ou 2.' })
  readonly semester!: number;
}
