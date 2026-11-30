import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  IsIn,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
} from 'class-validator';
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_CONDITIONS,
} from '../../models/listing.schema';

export class CreateListingDto {
  @ApiProperty({ enum: ['offer', 'request'], example: 'offer' })
  @IsIn(['offer', 'request'], { message: 'O tipo de publicação é inválido.' })
  readonly kind!: 'offer' | 'request';

  @ApiProperty({ enum: ['sale', 'donation', 'loan'], example: 'sale' })
  @IsIn(['sale', 'donation', 'loan'], { message: 'A modalidade é inválida.' })
  readonly type!: 'sale' | 'donation' | 'loan';

  @ApiProperty({ example: 'Calculadora científica' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'O título deve ser texto.' })
  @MinLength(1, { message: 'Indica um título.' })
  @MaxLength(120, { message: 'O título não pode exceder 120 caracteres.' })
  readonly title!: string;

  @ApiProperty({ example: 'Calculadora em bom estado.' })
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : value,
  )
  @IsString({ message: 'A descrição deve ser texto.' })
  @MinLength(1, { message: 'Indica uma descrição.' })
  @MaxLength(5000, { message: 'A descrição não pode exceder 5000 caracteres.' })
  readonly description!: string;

  @ApiProperty({ enum: MARKETPLACE_CATEGORIES, example: 'electronics' })
  @IsIn(MARKETPLACE_CATEGORIES, { message: 'A categoria é inválida.' })
  readonly category!: string;

  @ApiPropertyOptional({ enum: MARKETPLACE_CONDITIONS, example: 'good' })
  @ValidateIf(
    (object: CreateListingDto) =>
      object.kind === 'offer' || object.condition !== undefined,
  )
  @IsIn(MARKETPLACE_CONDITIONS, { message: 'O estado do bem é inválido.' })
  readonly condition?: string;

  @ApiPropertyOptional({ example: 2500, description: 'Preço em cêntimos.' })
  @ValidateIf(
    (object: CreateListingDto) =>
      (object.kind === 'offer' && object.type === 'sale') ||
      object.priceCents !== undefined,
  )
  @Type(() => Number)
  @IsInt({ message: 'O preço deve ser um número inteiro de cêntimos.' })
  @Min(1, { message: 'O preço deve ser superior a zero.' })
  @Max(Number.MAX_SAFE_INTEGER, { message: 'O preço é demasiado elevado.' })
  readonly priceCents?: number;
}
