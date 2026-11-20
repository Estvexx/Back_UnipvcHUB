import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  IsIn,
  IsMongoId,
  IsNotEmpty,
  IsString,
  Length,
  Matches,
} from 'class-validator';
import { COURSE_DEGREES } from '../../models/course.schema';

export class CreateCourseDto {
  @ApiProperty({
    description: 'Nome do curso',
    example: 'Engenharia Informática',
    minLength: 1,
    maxLength: 100,
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O nome deve ser um texto.' })
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @Length(1, 100, { message: 'O nome deve ter entre 1 e 100 caracteres.' })
  readonly name!: string;

  @ApiProperty({
    description: 'Código do curso',
    example: 'EI',
    minLength: 2,
    maxLength: 8,
    pattern: '^[A-Z]+$',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'O código deve ser um texto.' })
  @Length(2, 8, { message: 'O código deve ter entre 2 e 8 letras.' })
  @Matches(/^[A-Z]+$/, {
    message: 'O código deve conter apenas letras de A a Z.',
  })
  readonly code!: string;

  @ApiProperty({
    description:
      'Identificador do polo associado; preenche com um ID existente',
    example: '',
  })
  @IsMongoId({
    message: ({ value }: { value: unknown }) =>
      value === undefined ||
      value === null ||
      (typeof value === 'string' && !value.trim())
        ? 'O polo é obrigatório.'
        : 'O identificador do polo é inválido.',
  })
  readonly schoolId!: string;

  @ApiProperty({
    description: 'Tipo de formação',
    enum: COURSE_DEGREES,
    example: 'Licenciatura',
  })
  @IsIn(COURSE_DEGREES, {
    message:
      'O tipo de formação deve ser CTeSP, Licenciatura, Mestrado ou Doutoramento.',
  })
  readonly degree!: (typeof COURSE_DEGREES)[number];
}
