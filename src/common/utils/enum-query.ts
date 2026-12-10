import { BadRequestException } from '@nestjs/common';

export function enumQuery<T extends string>(
  input: string,
  values: Record<string, T>,
): T {
  const value = Object.values(values).find((candidate) => candidate === input);
  if (value === undefined)
    throw new BadRequestException('Invalid status filter');
  return value;
}
