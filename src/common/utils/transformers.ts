interface TransformInput {
  value: unknown;
}

export function trimString({ value }: TransformInput): unknown {
  return typeof value === 'string' ? value.trim() : value;
}

export function trimLowercaseString({ value }: TransformInput): unknown {
  return typeof value === 'string' ? value.trim().toLowerCase() : value;
}

export function normalizeDateToStartOfDay({ value }: TransformInput): unknown {
  // Date-only input must survive validation unchanged; parsing first rolls invalid dates forward.
  return typeof value === 'string' ? value.trim() : value;
}
