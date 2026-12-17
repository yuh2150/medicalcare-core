import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import * as jwt from 'jsonwebtoken';
import { medicalAiToken } from './medical-ai-token';

const credentials = {
  MEDICAL_AI_JWT_SECRET: 'test-only-medical-ai-secret-at-least-32-characters',
  MEDICAL_AI_JWT_ISSUER: 'core-test',
  MEDICAL_AI_JWT_AUDIENCE: 'ai-test',
  MEDICAL_AI_TENANT_ID: 'clinic-test',
};
describe('Medical AI credentials', () => {
  it.each([
    ['admin', 'internal:write rag:manage'],
    ['service', 'internal:write rag:read claims:verify kg:read'],
    ['admin', 'ml:infer'],
  ])('keeps %s credentials limited to %s', (role, scope) => {
    const token = medicalAiToken(
      new ConfigService(credentials),
      'verified-actor',
      [role],
      scope,
      'unconfigured',
    );
    const claims = jwt.verify(token, credentials.MEDICAL_AI_JWT_SECRET, {
      issuer: 'core-test',
      audience: 'ai-test',
      algorithms: ['HS256'],
    }) as jwt.JwtPayload;
    expect(claims.sub).toBe('verified-actor');
    expect(claims.tenant_id).toBe('clinic-test');
    expect(claims.roles).toEqual([role]);
    expect(claims.scope).toBe(scope);
    expect(claims.exp! - claims.iat!).toBe(60);
    expect(claims).not.toHaveProperty('password');
  });
  it.each([
    'MEDICAL_AI_JWT_SECRET',
    'MEDICAL_AI_JWT_ISSUER',
    'MEDICAL_AI_JWT_AUDIENCE',
  ])('fails closed without %s', (key) => {
    const config = new ConfigService({ ...credentials, [key]: undefined });
    expect(() =>
      medicalAiToken(config, 'actor', ['admin'], 'ml:infer', 'unconfigured'),
    ).toThrow(ServiceUnavailableException);
  });
  it('fails closed when MEDICAL_AI_JWT_SECRET is too short or a placeholder', () => {
    for (const bad of [
      'short-secret',
      'replace_with_a_unique_32_character_minimum_secret',
    ]) {
      const config = new ConfigService({
        ...credentials,
        MEDICAL_AI_JWT_SECRET: bad,
      });
      expect(() =>
        medicalAiToken(config, 'actor', ['admin'], 'ml:infer', 'unconfigured'),
      ).toThrow(ServiceUnavailableException);
    }
  });
});
