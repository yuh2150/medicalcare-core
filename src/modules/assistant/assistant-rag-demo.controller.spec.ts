import { ConfigService } from '@nestjs/config';
import { AssistantRagDemoController } from './assistant-rag-demo.controller';

describe('synthetic FAQ demo boundary', () => {
  const question = 'What time does the fictional demo help desk open?';
  afterEach(() => jest.restoreAllMocks());
  it('is disabled by default, including when only the demo flag is set', async () => {
    const fetch = jest.spyOn(global, 'fetch');
    for (const config of [{}, { RAG_DEMO_ENABLED: 'true' }]) {
      const controller = new AssistantRagDemoController(
        new ConfigService(config),
      );
      expect(controller.status().enabled).toBe(false);
      await expect(controller.chat({ question })).rejects.toThrow('disabled');
    }
    expect(fetch).not.toHaveBeenCalled();
  });
  it('requires the isolated staging environment and trusted HTTPS route', async () => {
    const fetch = jest.spyOn(global, 'fetch');
    const controller = new AssistantRagDemoController(
      new ConfigService({
        RAG_DEMO_ENABLED: 'true',
        STAGING_ISOLATED: 'true',
        DEPLOYMENT_ENVIRONMENT: 'staging',
        RAG_DEMO_SERVICE_KEY: 'unit-only-private-key-that-is-long-enough',
        RAG_DEMO_ORIGIN: 'http://untrusted',
      }),
    );
    await expect(controller.chat({ question })).rejects.toThrow(
      'not configured',
    );
    expect(fetch).not.toHaveBeenCalled();
  });
  it('does not return upstream secrets in an error', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new Error('unit-secret-upstream'));
    const controller = new AssistantRagDemoController(
      new ConfigService({
        RAG_DEMO_ENABLED: 'true',
        STAGING_ISOLATED: 'true',
        DEPLOYMENT_ENVIRONMENT: 'staging',
        RAG_DEMO_SERVICE_KEY: 'unit-only-private-key-that-is-long-enough',
        RAG_DEMO_ORIGIN: 'https://core.internal/staging-rag/chat',
      }),
    );
    await expect(controller.chat({ question })).rejects.toThrow(
      'Staging FAQ demo unavailable',
    );
  });
});
