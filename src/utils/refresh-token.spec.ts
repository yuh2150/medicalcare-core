import { ConfigService } from '@nestjs/config';
import { JwtUtilService } from './jwt.service';
import { hashRefreshToken, matchesRefreshToken } from './refresh-token';

describe('refresh token security (H02)', () => {
  const jwt = new JwtUtilService(
    new ConfigService({
      JWT_ACCESS_SECRET: 'test-access-secret-with-at-least-32-characters',
      JWT_REFRESH_SECRET: 'test-refresh-secret-with-at-least-32-characters',
    }),
  );
  const payload = {
    sub: '507f1f77bcf86cd799439011',
    email: 'test@example.com',
    role: 'customer',
    name: 'Test',
  };

  it('issues distinct tokens in the same second and rejects previous tokens sharing 72 bytes', () => {
    const previous = jwt.signRefreshToken(payload);
    const current = jwt.signRefreshToken(payload);
    expect(previous).not.toBe(current);
    expect(previous.slice(0, 72)).toBe(current.slice(0, 72));
    expect(matchesRefreshToken(current, hashRefreshToken(current))).toBe(true);
    expect(matchesRefreshToken(previous, hashRefreshToken(current))).toBe(
      false,
    );
  });

  it('rejects legacy and malformed digests', () => {
    expect(matchesRefreshToken('token', '$2b$legacy')).toBe(false);
    expect(matchesRefreshToken('token', '')).toBe(false);
  });
});
