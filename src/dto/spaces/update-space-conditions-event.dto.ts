import { IsMongoId } from 'class-validator';
import { UpdateSpaceConditionsDto } from './update-space-conditions.dto';

export class UpdateSpaceConditionsEventDto extends UpdateSpaceConditionsDto {
  @IsMongoId({ message: 'O identificador do espaço é inválido.' })
  readonly spaceId!: string;
}
