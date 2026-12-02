import { OmitType, PartialType } from '@nestjs/swagger';
import { CreateSpaceDto } from './create-space.dto';

export class UpdateSpaceDto extends PartialType(
  OmitType(CreateSpaceDto, ['schoolId'] as const),
  { skipNullProperties: false },
) {}
