const PRODUCTION_ENVIRONMENT = 'production';

function requireValue(name: string): string {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`${name} must be configured`);
  }
  return value;
}

function parseInteger(name: string, minimum: number, maximum: number): number {
  const value = process.env[name];
  if (value === undefined) {
    return minimum;
  }

  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(
      `${name} must be an integer between ${minimum} and ${maximum}`,
    );
  }
  return parsed;
}

export function validateEnvironment(
  config: Record<string, unknown>,
): Record<string, unknown> {
  const environment = process.env.NODE_ENV ?? 'development';
  requireValue('MONGO_URI');
  requireValue('REDIS_URL');
  const accessSecret = requireValue('JWT_ACCESS_SECRET');
  const refreshSecret = requireValue('JWT_REFRESH_SECRET');

  if (accessSecret.length < 32 || refreshSecret.length < 32) {
    throw new Error('JWT secrets must be at least 32 characters long');
  }
  if (accessSecret === refreshSecret) {
    throw new Error(
      'JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be different',
    );
  }

  parseInteger('PORT', 1, 65535);
  parseInteger('TRUST_PROXY_HOPS', 0, 5);

  if (environment === PRODUCTION_ENVIRONMENT) {
    const corsOrigins = requireValue('CORS_ORIGINS');
    if (corsOrigins.split(',').some((origin) => origin.trim() === '*')) {
      throw new Error('CORS_ORIGINS must not include * in production');
    }
    if (
      process.env.REDIS_URL?.startsWith('rediss://') &&
      process.env.REDIS_TLS_REJECT_UNAUTHORIZED === 'false'
    ) {
      throw new Error(
        'REDIS_TLS_REJECT_UNAUTHORIZED must not be false in production',
      );
    }
  }

  return config;
}
