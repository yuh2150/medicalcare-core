import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { medicalAiToken } from '../../common/utils/medical-ai-token';
import { resolveTrustedOrigin } from '../../common/utils/upstream-url';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

@Injectable()
export class AssistantEvidenceService {
  constructor(private readonly config: ConfigService) {}

  configured() {
    return (
      Boolean(
        this.config.get<string>('MEDICAL_AI_AGENT_URL') ||
        this.config.get<string>('MEDICAL_AI_URL'),
      ) &&
      [
        'MEDICAL_AI_JWT_SECRET',
        'MEDICAL_AI_JWT_ISSUER',
        'MEDICAL_AI_JWT_AUDIENCE',
      ].every((key) => Boolean(this.config.get<string>(key)))
    );
  }

  chat(message: string, actor: AuthenticatedUser, conversationId: string) {
    return this.forward(
      '/v1/agents/unified',
      actor,
      'POST',
      'rag:read kg:read',
      {
        message,
        conversation_id: conversationId,
        tenant_id: this.config.get<string>('MEDICAL_AI_TENANT_ID') || 'default',
      },
    );
  }

  clear(actor: AuthenticatedUser, conversationId: string) {
    return this.forward(
      '/v1/agents/conversations/' + encodeURIComponent(conversationId),
      actor,
      'DELETE',
      'rag:read',
    );
  }

  async search(
    tool: string,
    query: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const message =
      tool === 'query_knowledge_graph'
        ? `knowledge graph: ${query}`
        : tool === 'search_clinical_guidelines'
          ? `clinical guideline: ${query}`
          : tool === 'suggest_differential_diagnosis'
            ? `Differential diagnosis literature for clinician consideration: ${query}`
            : query;
    return this.forward(
      '/v1/agents/run/internal',
      actor,
      'POST',
      'internal:write rag:read claims:verify kg:read',
      {
        message,
        tenant_id: this.config.get<string>('MEDICAL_AI_TENANT_ID') || 'default',
        ...(tool === 'verify_medical_claim' ? { claim_text: query } : {}),
      },
    );
  }

  private async forward(
    path: string,
    actor: AuthenticatedUser,
    method: string,
    scope: string,
    payload?: unknown,
  ): Promise<Record<string, unknown>> {
    const origin =
      (path === '/v1/agents/unified' || method === 'DELETE'
        ? this.config.get<string>('MEDICAL_AI_AGENT_URL')
        : undefined) || this.config.get<string>('MEDICAL_AI_URL');
    const parsed = resolveTrustedOrigin(this.config, origin, {
      allowLocalHosts: ['localhost', '127.0.0.1', 'medical-ai'],
      unavailableMessage: origin
        ? 'Medical AI requires a trusted HTTPS origin'
        : 'Medical AI integration is not configured',
    });
    const token = medicalAiToken(
      this.config,
      actor.id,
      ['service'],
      scope,
      'Medical AI integration is not configured',
    );
    try {
      const response = await fetch(parsed.origin + path, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(30000),
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        ...(payload === undefined ? {} : { body: JSON.stringify(payload) }),
      });
      if (!response.ok) throw new Error('upstream_failed');
      if (method === 'DELETE' && response.status === 204) return {};
      const data: unknown = await response.json();
      if (
        !data ||
        typeof data !== 'object' ||
        !('answer' in data) ||
        typeof data.answer !== 'string'
      )
        throw new Error('invalid_contract');
      return data;
    } catch {
      throw new BadGatewayException(
        'Medical AI did not return a verified response',
      );
    }
  }
}
