import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { AssistantEvidenceService } from './assistant-evidence.service';
import { AssistantKnowledgeController } from './assistant-knowledge.controller';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

const settings = {
  MEDICAL_AI_URL: 'https://medical-ai.test',
  MEDICAL_AI_JWT_SECRET: 'unit-only-strong-secret-at-least-32-characters',
  MEDICAL_AI_JWT_ISSUER: 'core-unit',
  MEDICAL_AI_JWT_AUDIENCE: 'ai-unit',
  MEDICAL_AI_TENANT_ID: 'unit-tenant',
};
const actor = { id: 'verified-owner' } as AuthenticatedUser;

afterEach(() => jest.restoreAllMocks());

it('forwards knowledge conversation with the verified owner, tenant and read-only scopes', async () => {
  const mock = jest.spyOn(global, 'fetch').mockResolvedValue(
    new Response(
      JSON.stringify({
        answer: 'Evidence',
        conversation_id: 'unit-conversation-001',
      }),
    ),
  );
  const controller = new AssistantKnowledgeController(
    new AssistantEvidenceService(new ConfigService(settings)),
  );
  await controller.chat(
    {
      message: 'Bệnh này có lây không?',
      conversation_id: 'unit-conversation-001',
    },
    actor,
  );
  const [url, options] = mock.mock.calls[0];
  expect(url).toBe('https://medical-ai.test/v1/agents/unified');
  const token = (
    options!.headers as Record<string, string>
  ).Authorization.slice(7);
  const claims = jwt.verify(token, settings.MEDICAL_AI_JWT_SECRET, {
    issuer: settings.MEDICAL_AI_JWT_ISSUER,
    audience: settings.MEDICAL_AI_JWT_AUDIENCE,
  }) as jwt.JwtPayload;
  expect(claims.sub).toBe(actor.id);
  expect(claims.scope).toBe('rag:read kg:read');
  expect(claims.scope).not.toContain('ml:infer');
  expect(claims.scope).not.toContain('internal:write');
  expect(JSON.parse(options!.body as string)).toEqual({
    message: 'Bệnh này có lây không?',
    conversation_id: 'unit-conversation-001',
    tenant_id: 'unit-tenant',
  });
});

it('clears the same owner-scoped AI memory without forwarding client credentials', async () => {
  const mock = jest
    .spyOn(global, 'fetch')
    .mockResolvedValue(new Response(null, { status: 204 }));
  const controller = new AssistantKnowledgeController(
    new AssistantEvidenceService(new ConfigService(settings)),
  );
  await controller.clear({ id: 'unit-conversation-001' }, actor);
  expect(mock.mock.calls[0][0]).toBe(
    'https://medical-ai.test/v1/agents/conversations/unit-conversation-001',
  );
  expect(mock.mock.calls[0][1]!.method).toBe('DELETE');
});
