import {
  BadGatewayException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { AssistantEvidenceService } from './assistant-evidence.service';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

describe('Medical AI boundary', () => {
  const actor = { id: 'verified-actor' } as AuthenticatedUser;
  afterEach(() => jest.restoreAllMocks());
  it('requires explicit upstream configuration', async () => {
    await expect(
      new AssistantEvidenceService(new ConfigService({})).search(
        'medical_rag_search',
        'topic',
        actor,
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
  it('issues a bounded service JWT and sends no patient record or browser credential', async () => {
    const config = new ConfigService({
      MEDICAL_AI_URL: 'https://medical-ai.test',
      MEDICAL_AI_JWT_SECRET: 'test-only-strong-secret-at-least-32-characters',
      MEDICAL_AI_JWT_ISSUER: 'core-test',
      MEDICAL_AI_JWT_AUDIENCE: 'ai-test',
      MEDICAL_AI_TENANT_ID: 'test-tenant',
    });
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(
          JSON.stringify({ answer: 'Evidence result', citations: [] }),
          { status: 200 },
        ),
      );
    await new AssistantEvidenceService(config).search(
      'verify_medical_claim',
      'claim',
      actor,
    );
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://medical-ai.test/v1/agents/run/internal');
    const authorization = (options?.headers as Record<string, string>)
      .Authorization;
    const claims = jwt.verify(
      authorization.slice(7),
      config.get<string>('MEDICAL_AI_JWT_SECRET')!,
      { issuer: 'core-test', audience: 'ai-test' },
    ) as jwt.JwtPayload;
    expect(claims.sub).toBe(actor.id);
    expect(claims.roles).toEqual(['service']);
    expect(claims.scope).toContain('internal:write');
    expect(Number(claims.exp) - Number(claims.iat)).toBe(60);
    const body = options?.body;
    if (typeof body !== 'string') throw new Error('Expected JSON request body');
    expect(JSON.parse(body)).toEqual({
      message: 'claim',
      tenant_id: 'test-tenant',
      claim_text: 'claim',
    });
  });
  it('returns a safe failure for invalid provider responses', async () => {
    const config = new ConfigService({
      MEDICAL_AI_URL: 'https://medical-ai.test',
      MEDICAL_AI_JWT_SECRET: 'test-only-strong-secret-at-least-32-characters',
      MEDICAL_AI_JWT_ISSUER: 'core-test',
      MEDICAL_AI_JWT_AUDIENCE: 'ai-test',
    });
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ secret: 'must-not-escape' }), {
        status: 200,
      }),
    );
    await expect(
      new AssistantEvidenceService(config).search(
        'medical_rag_search',
        'topic',
        actor,
      ),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
  it('routes chat through Unified LangGraph /v1/agents/unified and allows medical-ai Docker DNS', async () => {
    const config = new ConfigService({
      MEDICAL_AI_URL: 'http://medical-ai:8000',
      MEDICAL_AI_JWT_SECRET: 'test-only-strong-secret-at-least-32-characters',
      MEDICAL_AI_JWT_ISSUER: 'core-test',
      MEDICAL_AI_JWT_AUDIENCE: 'ai-test',
      NODE_ENV: 'development',
    });
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          conversation_id: 'conv-unified-1234',
          lane: 'consultation_support',
          specialists_used: ['rag'],
          answer: 'Unified answer',
          citations: [],
        }),
        { status: 200 },
      ),
    );
    const result = await new AssistantEvidenceService(config).chat(
      'What is melanoma?',
      actor,
      'conv-unified-1234',
    );
    expect(result.lane).toBe('consultation_support');
    const [url] = fetchMock.mock.calls[0];
    expect(url).toBe('http://medical-ai:8000/v1/agents/unified');
  });
});
