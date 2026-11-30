import { ApiPropertyOptional } from '@nestjs/swagger';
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

const trim = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;
const supplied = (_: unknown, value: unknown) => value !== undefined;

export class UpdateListingDto {
  @ApiPropertyOptional({ example: 'Calculadora científica' })
  @ValidateIf(supplied)
  @Transform(trim)
  @IsString({ message: 'O título deve ser texto.' })
  @MinLength(1, { message: 'Indica um título.' })
  @MaxLength(120, { message: 'O título não pode exceder 120 caracteres.' })
  readonly title?: string;

  @ApiPropertyOptional({ example: 'Em bom estado.' })
  @ValidateIf(supplied)
  @Transform(trim)
  @IsString({ message: 'A descrição deve ser texto.' })
  @MinLength(1, { message: 'Indica uma descrição.' })
  @MaxLength(5000, { message: 'A descrição não pode exceder 5000 caracteres.' })
  readonly description?: string;

  @ApiPropertyOptional({ enum: MARKETPLACE_CATEGORIES })
  @ValidateIf(supplied)
  @IsIn(MARKETPLACE_CATEGORIES, { message: 'A categoria é inválida.' })
  readonly category?: string;

  @ApiPropertyOptional({ enum: MARKETPLACE_CONDITIONS })
  @ValidateIf(supplied)
  @IsIn(MARKETPLACE_CONDITIONS, { message: 'O estado do bem é inválido.' })
  readonly condition?: string;

  @ApiPropertyOptional({ example: 2500, description: 'Preço em cêntimos.' })
  @ValidateIf(supplied)
  @Type(() => Number)
  @IsInt({ message: 'O preço deve ser um número inteiro de cêntimos.' })
  @Min(1, { message: 'O preço deve ser superior a zero.' })
  @Max(Number.MAX_SAFE_INTEGER, { message: 'O preço é demasiado elevado.' })
  readonly priceCents?: number;
}

export class MarketplacePageDto {
  @ApiPropertyOptional({ default: 1 })
  @ValidateIf(supplied)
  @Type(() => Number)
  @IsInt({ message: 'A página deve ser um número inteiro.' })
  @Min(1, { message: 'A página deve ser igual ou superior a 1.' })
  readonly page = 1;

  @ApiPropertyOptional({ default: 10, maximum: 100 })
  @ValidateIf(supplied)
  @Type(() => Number)
  @IsInt({ message: 'O limite deve ser um número inteiro.' })
  @Min(1, { message: 'O limite deve ser igual ou superior a 1.' })
  @Max(100, { message: 'O limite máximo é 100.' })
  readonly limit = 10;
}

export class ListMarketplaceDto extends MarketplacePageDto {
  @ApiPropertyOptional({ example: 'calculadora' })
  @ValidateIf(supplied)
  @Transform(trim)
  @IsString({ message: 'A pesquisa deve ser texto.' })
  @MinLength(1, { message: 'A pesquisa não pode estar vazia.' })
  @MaxLength(120, { message: 'A pesquisa não pode exceder 120 caracteres.' })
  readonly search?: string;

  @ApiPropertyOptional({ enum: ['offer', 'request'] })
  @ValidateIf(supplied)
  @IsIn(['offer', 'request'], { message: 'O tipo de publicação é inválido.' })
  readonly kind?: string;

  @ApiPropertyOptional({ enum: ['sale', 'donation', 'loan'] })
  @ValidateIf(supplied)
  @IsIn(['sale', 'donation', 'loan'], { message: 'A modalidade é inválida.' })
  readonly type?: string;

  @ApiPropertyOptional({ enum: MARKETPLACE_CATEGORIES })
  @ValidateIf(supplied)
  @IsIn(MARKETPLACE_CATEGORIES, { message: 'A categoria é inválida.' })
  readonly category?: string;
}
