import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { ConfigService } from '@nestjs/config';
import { HttpException, ServiceUnavailableException } from '@nestjs/common';
import {
  AgentChatDto,
  AgentConfirmDto,
  AgentReviewDecisionDto,
  AssistantAgentController,
} from './assistant-agent.controller';

describe('Agent orchestration gateway', () => {
  afterEach(() => jest.restoreAllMocks());
  it('fails closed until explicitly configured', async () => {
    await expect(
      new AssistantAgentController(new ConfigService({})).chat(
        'Bearer verified',
        { message: 'hello' },
      ),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
  it('forwards only to configured agent and disables redirects', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          message: 'Need confirmation',
          requires_confirmation: true,
        }),
        { status: 200 },
      ),
    );
    const controller = new AssistantAgentController(
      new ConfigService({ CARE_AGENT_ORIGIN: 'https://agent.test' }),
    );
    const result: unknown = await controller.chat('Bearer verified', {
      message: 'hello',
    });
    expect(result).toEqual({
      message: 'Need confirmation',
      requires_confirmation: true,
    });
    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe('https://agent.test/api/v1/agent/chat');
    expect(options?.redirect).toBe('error');
    expect(options?.headers).toEqual({
      Authorization: 'Bearer verified',
      'Content-Type': 'application/json',
    });
  });
  it('does not retry an ambiguous confirmation outcome or expose upstream data', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockRejectedValue(new Error('secret-body'));
    const controller = new AssistantAgentController(
      new ConfigService({ CARE_AGENT_ORIGIN: 'https://agent.test' }),
    );
    await expect(
      controller.confirm('Bearer verified', {
        confirmation_id: 'opaque',
        confirmed: true,
      }),
    ).rejects.toBeInstanceOf(HttpException);
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
  it('rejects non-TLS production transport', async () => {
    const controller = new AssistantAgentController(
      new ConfigService({
        CARE_AGENT_ORIGIN: 'http://localhost:8010',
        NODE_ENV: 'production',
      }),
    );
    await expect(
      controller.chat('Bearer verified', { message: 'hello' }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
  it('validates and forwards structured action, strict confirm, and review decision contracts', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ status: 'completed' }), {
          status: 200,
        }),
      ),
    );
    const controller = new AssistantAgentController(
      new ConfigService({ CARE_AGENT_ORIGIN: 'https://agent.test' }),
    );

    const chatDto = plainToInstance(AgentChatDto, {
      message: 'Tìm bác sĩ',
      action: { tool: 'search_doctors', arguments: { query: 'tim mạch' } },
    });
    expect(
      await validate(chatDto, { forbidNonWhitelisted: true, whitelist: true }),
    ).toHaveLength(0);
    await controller.chat('Bearer verified', chatDto);
    const chatBody = fetchMock.mock.calls[0][1]?.body;
    expect(typeof chatBody).toBe('string');
    expect(JSON.parse(chatBody as string)).toEqual({
      message: 'Tìm bác sĩ',
      action: { tool: 'search_doctors', arguments: { query: 'tim mạch' } },
    });

    const badConfirm = plainToInstance(AgentConfirmDto, {
      confirmation_id: '550e8400-e29b-41d4-a716-446655440000',
      confirmed: false,
    });
    expect(await validate(badConfirm)).not.toHaveLength(0);

    const badDecision = plainToInstance(AgentReviewDecisionDto, {
      decision: 'needs_revision',
      notes: 'legacy field',
    });
    expect(
      await validate(badDecision, {
        forbidNonWhitelisted: true,
        whitelist: true,
      }),
    ).not.toHaveLength(0);

    const goodDecision = plainToInstance(AgentReviewDecisionDto, {
      decision: 'approved',
      note: 'Reviewed clinically',
    });
    expect(
      await validate(goodDecision, {
        forbidNonWhitelisted: true,
        whitelist: true,
      }),
    ).toHaveLength(0);
    await controller.decide(
      'Bearer verified',
      { id: '507f1f77bcf86cd799439011' },
      goodDecision,
    );
    const decisionBody = fetchMock.mock.calls[1][1]?.body;
    expect(typeof decisionBody).toBe('string');
    expect(JSON.parse(decisionBody as string)).toEqual({
      decision: 'approved',
      note: 'Reviewed clinically',
    });
  });
});
