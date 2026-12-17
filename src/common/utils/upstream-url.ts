import { ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export interface TrustedOriginOptions {
  allowLocalHosts?: string[];
  allowPathPrefix?: string;
  unavailableMessage: string;
}

/**
 * Validates that an upstream service URL is a trusted HTTPS origin
 * (or an explicitly allowlisted local host outside production).
 */
export function resolveTrustedOrigin(
  config: ConfigService,
  rawUrl: string | undefined,
  options: TrustedOriginOptions,
): URL {
  if (!rawUrl) {
    throw new ServiceUnavailableException(options.unavailableMessage);
  }
  let url: URL;
  try {
    url = new URL(rawUrl);
  } catch {
    throw new ServiceUnavailableException(options.unavailableMessage);
  }
  const isProd = config.get<string>('NODE_ENV') === 'production';
  const localHosts = options.allowLocalHosts ?? ['localhost', '127.0.0.1'];
  const isAllowedLocal = !isProd && localHosts.includes(url.hostname);
  const validProtocol =
    url.protocol === 'https:' || (isAllowedLocal && url.protocol === 'http:');
  const validPath = options.allowPathPrefix
    ? url.pathname === '/' || url.pathname === options.allowPathPrefix
    : url.pathname === '/';

  if (
    !validProtocol ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !validPath
  ) {
    throw new ServiceUnavailableException(options.unavailableMessage);
  }
  return url;
}

/**
 * Resolves a bounded timeout (in ms) from environment configuration.
 */
export function resolveServiceTimeoutMs(
  config: ConfigService,
  envKey: string,
  defaultMs: number,
  minMs = 1000,
  maxMs = 600_000,
): number {
  const parsed = Number(config.get<string>(envKey));
  if (!Number.isFinite(parsed) || parsed < minMs || parsed > maxMs) {
    return defaultMs;
  }
  return Math.floor(parsed);
}
