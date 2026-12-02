import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsInt, Min, Max, ValidateIf } from 'class-validator';
import {
  NOISE_LEVELS,
  WIFI_LEVELS,
  SPACE_STATUSES,
} from '../../models/space.schema';

export class UpdateSpaceConditionsDto {
  @ApiPropertyOptional({ example: 40, minimum: 0, maximum: 100 })
  @ValidateIf((_, value) => value !== undefined)
  @IsInt({ message: 'A ocupação deve ser um número inteiro.' })
  @Min(0, { message: 'A ocupação mínima é 0%.' })
  @Max(100, { message: 'A ocupação máxima é 100%.' })
  readonly occupancy?: number;

  @ApiPropertyOptional({ enum: NOISE_LEVELS, example: 'low' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(NOISE_LEVELS, { message: 'O nível de ruído é inválido.' })
  readonly noise?: (typeof NOISE_LEVELS)[number];

  @ApiPropertyOptional({ enum: WIFI_LEVELS, example: 'good' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(WIFI_LEVELS, { message: 'A qualidade do Wi-Fi é inválida.' })
  readonly wifi?: (typeof WIFI_LEVELS)[number];

  @ApiPropertyOptional({ enum: SPACE_STATUSES, example: 'open' })
  @ValidateIf((_, value) => value !== undefined)
  @IsIn(SPACE_STATUSES, { message: 'O estado deve ser open ou closed.' })
  readonly status?: (typeof SPACE_STATUSES)[number];
}
