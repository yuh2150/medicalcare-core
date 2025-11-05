import { SetMetadata } from '@nestjs/common';

export const OWNERSHIP_KEY = 'ownership';
export const OWNERSHIP_REQUIRED = 'required';
export const OWNERSHIP_OPTIONAL = 'optional';

/**
 * Decorator để đánh dấu endpoint cần check ownership
 * @param required - true nếu bắt buộc phải là owner, false nếu admin có thể bypass
 */
export const RequireOwnership = (required: boolean = true) =>
  SetMetadata(OWNERSHIP_KEY, required ? OWNERSHIP_REQUIRED : OWNERSHIP_OPTIONAL);

