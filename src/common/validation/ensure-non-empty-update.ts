import { BadRequestException } from '@nestjs/common';

export function ensureNonEmptyUpdate(
  dto: object,
  options: { ignoreUndefined?: boolean } = {},
): void {
  const hasFields = options.ignoreUndefined
    ? Object.values(dto).some((value) => value !== undefined)
    : Object.keys(dto).length > 0;

  if (!hasFields) {
    throw new BadRequestException(
      'Indica pelo menos um campo para atualizar.',
    );
  }
}
