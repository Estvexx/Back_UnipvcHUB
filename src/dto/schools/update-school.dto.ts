import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsBoolean, ValidateIf } from 'class-validator';

import { CreateSchoolDto } from './create-school.dto';

export class UpdateSchoolDto extends PartialType(CreateSchoolDto) {
  @ApiPropertyOptional({
    description: 'Indica se a escola está ativa',
    example: false,
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsBoolean({
    message: 'O campo active deve ser true ou false.',
  })
  active?: boolean;
}
