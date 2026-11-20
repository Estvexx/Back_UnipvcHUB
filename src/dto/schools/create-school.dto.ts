import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsString, Length, Matches } from 'class-validator';

export class CreateSchoolDto {
  @ApiProperty({
    description: 'Nome do Polo',
    example: 'Escola Superior de Tecnologia e Gestão',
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
    description: 'Sigla da escola',
    example: 'ESTG',
    minLength: 2,
    maxLength: 8,
    pattern: '^[A-Z]+$',
  })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim().toUpperCase() : value,
  )
  @IsString({ message: 'A sigla deve ser um texto.' })
  @IsNotEmpty({ message: 'A sigla é obrigatória.' })
  @Length(2, 8, { message: 'A sigla deve ter entre 2 e 8 letras.' })
  @Matches(/^[A-Z]+$/, {
    message: 'A sigla deve conter apenas letras de A a Z.',
  })
  readonly code!: string;
}
