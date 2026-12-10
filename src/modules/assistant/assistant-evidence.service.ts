import {
  BadGatewayException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as jwt from 'jsonwebtoken';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

@Injectable()
export class AssistantEvidenceService {
  constructor(private readonly config: ConfigService) {}

  async search(
    tool: string,
    query: string,
    actor: AuthenticatedUser,
  ): Promise<Record<string, unknown>> {
    const origin = this.config.get<string>('MEDICAL_AI_URL');
    const secret = this.config.get<string>('MEDICAL_AI_JWT_SECRET');
    const issuer = this.config.get<string>('MEDICAL_AI_JWT_ISSUER');
    const audience = this.config.get<string>('MEDICAL_AI_JWT_AUDIENCE');
    if (!origin || !secret || !issuer || !audience)
      throw new ServiceUnavailableException(
        'Medical AI integration is not configured',
      );
    const parsed = new URL(origin);
    if (
      parsed.username ||
      parsed.password ||
      parsed.search ||
      parsed.hash ||
      (parsed.protocol !== 'https:' &&
        !['localhost', '127.0.0.1'].includes(parsed.hostname))
    )
      throw new ServiceUnavailableException(
        'Medical AI requires a trusted HTTPS origin',
      );
    const tenant = this.config.get<string>('MEDICAL_AI_TENANT_ID') || 'default';
    // Server creates a bounded audience-specific credential; the browser token is never forwarded.
    const token = jwt.sign(
      {
        sub: actor.id,
        tenant_id: tenant,
        roles: ['service'],
        scope: 'internal:write rag:read claims:verify kg:read',
      },
      secret,
      { issuer, audience, expiresIn: 60, algorithm: 'HS256' },
    );
    const message =
      tool === 'query_knowledge_graph'
        ? `knowledge graph: ${query}`
        : tool === 'search_clinical_guidelines'
          ? `clinical guideline: ${query}`
          : tool === 'suggest_differential_diagnosis'
            ? `Differential diagnosis literature for clinician consideration: ${query}`
            : query;
    try {
      const response = await fetch(
        origin.replace(/\/$/, '') + '/v1/agents/run/internal',
        {
          method: 'POST',
          redirect: 'error',
          signal: AbortSignal.timeout(30000),
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message,
            tenant_id: tenant,
            ...(tool === 'verify_medical_claim' ? { claim_text: query } : {}),
          }),
        },
      );
      if (!response.ok) throw new Error('upstream_failed');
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
