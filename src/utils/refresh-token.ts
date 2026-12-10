import { createHash, timingSafeEqual } from 'crypto';

/** Hash all bytes of a signed JWT; bcrypt truncates after 72 bytes. */
export function hashRefreshToken(token: string): string {
  return `sha256:${createHash('sha256').update(token, 'utf8').digest('hex')}`;
}

export function matchesRefreshToken(token: string, digest: string): boolean {
  if (!/^sha256:[a-f0-9]{64}$/.test(digest)) return false;
  return timingSafeEqual(
    Buffer.from(hashRefreshToken(token)),
    Buffer.from(digest),
  );
}
