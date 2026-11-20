import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsMongoId, Max, Min } from 'class-validator';

export class CreateUserProfileDto {
  @ApiProperty({ description: 'Identificador do curso ativo', example: '' })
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
  readonly academicYear!: number;

  @ApiProperty({
    description: 'Indica se o estudante é Erasmus',
    example: false,
  })
  @IsBoolean({ message: 'Indica se o estudante é Erasmus com true ou false.' })
  readonly isErasmus!: boolean;
}
