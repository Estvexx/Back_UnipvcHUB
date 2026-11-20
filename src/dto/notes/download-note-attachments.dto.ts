import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  ArrayUnique,
  IsArray,
  IsMongoId,
  ValidateIf,
} from 'class-validator';

export class DownloadNoteAttachmentsDto {
  @ApiPropertyOptional({
    type: [String],
    description:
      'IDs dos anexos a descarregar. Omite o campo para descarregar todos.',
  })
  @ValidateIf((_object, value: unknown) => value !== undefined)
  @IsArray({ message: 'Os anexos devem ser indicados numa lista.' })
  @ArrayNotEmpty({ message: 'Seleciona pelo menos um anexo ou omite a lista.' })
  @ArrayUnique({ message: 'Não repitas identificadores de anexos.' })
  @IsMongoId({
    each: true,
    message: 'Os identificadores dos anexos devem ser válidos.',
  })
  readonly attachmentIds?: string[];
}
