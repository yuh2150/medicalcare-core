import {
  BadGatewayException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { SkinResearchController } from './skin-research.controller';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

describe('Skin research boundary', () => {
  const actor = { id: 'verified-admin' } as AuthenticatedUser;
  const file = {
    buffer: Buffer.from([
      0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
    ]),
    mimetype: 'image/png',
  };
  const settings = {
    SKIN_RESEARCH_ENABLED: 'true',
    STAGING_ISOLATED: 'true',
    DEPLOYMENT_ENVIRONMENT: 'staging',
    SKIN_AI_URL: 'http://127.0.0.1:18808',
    MEDICAL_AI_JWT_SECRET: 'test-only-secret-longer-than-32-characters',
    MEDICAL_AI_JWT_ISSUER: 'core-test',
    MEDICAL_AI_JWT_AUDIENCE: 'skin-test',
    MEDICAL_AI_TENANT_ID: 'research-tenant',
  };
  afterEach(() => jest.restoreAllMocks());
  it('uploads images to the existing Skin Agent with bounded scopes and conversation context', async () => {
    const payload = {
      answer: 'Research only',
      conversation_id: 'unit-conversation-001',
      escalated: true,
      skin_analysis: { release: 'BLOCKED', requires_review: true, images: [] },
    };
    const mock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify(payload)));
    const result = await new SkinResearchController(
      new ConfigService(settings),
    ).analyze(
      [file],
      {
        message: 'Tôi đang bị bệnh gì?',
        conversation_id: 'unit-conversation-001',
        xai_method: 'gradcam',
      },
      actor,
    );
    expect(result).toEqual(payload);
    const [url, options] = mock.mock.calls[0];
    expect(url).toBe('http://127.0.0.1:18808/v1/agents/skin-analysis');
    expect((options!.body as FormData).get('conversation_id')).toBe(
      'unit-conversation-001',
    );
    expect((options!.body as FormData).getAll('files')).toHaveLength(1);
    const claims = jwt.verify(
      (options!.headers as Record<string, string>).Authorization.slice(7),
      settings.MEDICAL_AI_JWT_SECRET,
    ) as jwt.JwtPayload;
    expect(claims.scope).toBe('ml:infer rag:read kg:read');
    expect(claims.sub).toBe(actor.id);
  });
  it('rejects a Skin Agent response that clears the clinical release hold', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: 'Unsafe',
          conversation_id: 'unit-conversation-001',
          skin_analysis: { release: 'APPROVED', requires_review: false },
        }),
      ),
    );
    await expect(
      new SkinResearchController(new ConfigService(settings)).analyze(
        [file],
        { message: 'image' },
        actor,
      ),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
  it('is disabled by default', async () => {
    const controller = new SkinResearchController(new ConfigService({}));
    expect(controller.status().enabled).toBe(false);
    await expect(controller.predict(file, actor)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
  it('cannot enable research in production', () => {
    const controller = new SkinResearchController(
      new ConfigService({ ...settings, DEPLOYMENT_ENVIRONMENT: 'production' }),
    );
    expect(controller.status().enabled).toBe(false);
  });
  it('rejects files whose magic bytes do not match their declared MIME type', async () => {
    const controller = new SkinResearchController(new ConfigService(settings));
    const spoofed = {
      buffer: Buffer.from('<svg onload=alert(1)></svg>'),
      mimetype: 'image/png',
    };
    await expect(controller.predict(spoofed, actor)).rejects.toBeInstanceOf(
      BadRequestException,
    );
    await expect(
      controller.analyze([spoofed], { message: 'check' }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('uses a short-lived ml-only JWT and preserves abstention', async () => {
    const mock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          status: 'ABSTAINED',
          abstained: true,
          abstention_reasons: ['MODEL_NOT_QUALIFIED'],
          probabilities: { Eczema: 0.5, Urticaria: 0.5 },
          model_uri: '/private/weights.pt',
        }),
      ),
    );
    const controller = new SkinResearchController(new ConfigService(settings));
    const result = await controller.predict(file, actor);
    expect(result.status).toBe('ABSTAINED');
    expect(result.release).toBe('BLOCKED');
    expect(JSON.stringify(result)).not.toContain('private');
    const options = mock.mock.calls[0][1]!;
    const token = (
      options.headers as Record<string, string>
    ).Authorization.slice(7);
    const claims = jwt.verify(token, settings.MEDICAL_AI_JWT_SECRET, {
      issuer: 'core-test',
      audience: 'skin-test',
    }) as jwt.JwtPayload;
    expect(claims.sub).toBe(actor.id);
    expect(claims.scope).toBe('ml:infer');
    expect(claims.tenant_id).toBe('research-tenant');
    expect(claims.exp! - claims.iat!).toBe(60);
    expect(options.redirect).toBe('error');
  });
  it('rejects confident or non-abstaining upstream results', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ status: 'PREDICTED', abstained: false })),
      );
    await expect(
      new SkinResearchController(new ConfigService(settings)).predict(
        file,
        actor,
      ),
    ).rejects.toBeInstanceOf(BadGatewayException);
  });
  it('reports insufficient image quality as a validation error', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(
        new Response(JSON.stringify({ status: 'INVALID_IMAGE' })),
      );
    await expect(
      new SkinResearchController(new ConfigService(settings)).predict(
        file,
        actor,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
  it('rejects arbitrary remote origins before sending an image', async () => {
    const mock = jest.spyOn(global, 'fetch');
    const controller = new SkinResearchController(
      new ConfigService({ ...settings, SKIN_AI_URL: 'https://example.com' }),
    );
    await expect(controller.predict(file, actor)).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
    expect(mock).not.toHaveBeenCalled();
  });
  it('allows doctor role and medical-ai Docker DNS in non-production', async () => {
    const mock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          answer: 'Research only',
          conversation_id: 'unit-conversation-002',
          skin_analysis: {
            release: 'BLOCKED',
            requires_review: true,
            images: [],
          },
        }),
      ),
    );
    const doctorActor = {
      id: 'verified-doctor',
      role: 'doctor',
    } as AuthenticatedUser;
    const result = await new SkinResearchController(
      new ConfigService({
        ...settings,
        SKIN_AI_URL: 'http://medical-ai:8000',
        NODE_ENV: 'development',
      }),
    ).analyze([file], { message: 'skin check' }, doctorActor);
    expect(result.conversation_id).toBe('unit-conversation-002');
    const [url, options] = mock.mock.calls[0];
    expect(url).toBe('http://medical-ai:8000/v1/agents/skin-analysis');
    const claims = jwt.verify(
      (options!.headers as Record<string, string>).Authorization.slice(7),
      settings.MEDICAL_AI_JWT_SECRET,
    ) as jwt.JwtPayload;
    expect(claims.roles).toEqual(['clinician']);
  });
  it('rejects invalid format and artifact traversal', async () => {
    const controller = new SkinResearchController(new ConfigService(settings));
    await expect(
      controller.predict({ ...file, mimetype: 'application/pdf' }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      controller.artifact('../private', actor),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
