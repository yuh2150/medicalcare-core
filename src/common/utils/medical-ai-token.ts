import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';

/** Server-to-server credential only; callers retain their own origin and scope policies. */
export function medicalAiToken(
  config: ConfigService,
  subject: string,
  roles: string[],
  scope: string,
  unavailableMessage: string,
): string {
  const secret = config.get<string>('MEDICAL_AI_JWT_SECRET');
  const issuer = config.get<string>('MEDICAL_AI_JWT_ISSUER');
  const audience = config.get<string>('MEDICAL_AI_JWT_AUDIENCE');
  if (
    !secret ||
    secret.length < 32 ||
    secret.toLowerCase().startsWith('replace_with_') ||
    secret.toLowerCase().startsWith('change_me') ||
    !issuer ||
    !audience
  )
    throw new ServiceUnavailableException(unavailableMessage);
  return jwt.sign(
    {
      sub: subject,
      tenant_id: config.get<string>('MEDICAL_AI_TENANT_ID') || 'default',
      roles,
      scope,
    },
    secret,
    { issuer, audience, expiresIn: 60, algorithm: 'HS256' },
  );
}
