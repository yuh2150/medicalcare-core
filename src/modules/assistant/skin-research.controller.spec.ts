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
    buffer: Buffer.from('test image fixture'),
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
