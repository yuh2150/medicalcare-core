import {
  BadGatewayException,
  BadRequestException,
  HttpException,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { medicalAiToken } from '../../common/utils/medical-ai-token';

export interface StoredDocument {
  storage_key: string;
  checksum: string;
  size: number;
  mime_type: string;
  approval_status?: string;
  processing_status?: string;
}
@Injectable()
export class DocumentsGateway {
  constructor(private readonly config: ConfigService) {}
  tenant() {
    return this.config.get<string>('MEDICAL_AI_TENANT_ID') || 'default';
  }
  async request(
    id: string,
    actor: string,
    action: string,
    method: string,
    body?: FormData,
  ): Promise<Response> {
    const origin = this.config.get<string>('MEDICAL_AI_URL');
    if (!origin)
      throw new ServiceUnavailableException(
        'Document storage and ingestion integration is not configured',
      );
    const token = medicalAiToken(
      this.config,
      actor,
      ['admin'],
      'internal:write rag:manage',
      'Document storage and ingestion integration is not configured',
    );
    const url = new URL(origin);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      (url.protocol !== 'https:' &&
        !['localhost', '127.0.0.1'].includes(url.hostname))
    )
      throw new ServiceUnavailableException(
        'Medical AI requires a trusted HTTPS origin',
      );
    try {
      const response = await fetch(
        origin.replace(/\/$/, '') + `/v1/rag/admin/documents/${id}${action}`,
        {
          method,
          body,
          headers: { Authorization: `Bearer ${token}` },
          redirect: 'error',
          signal: AbortSignal.timeout(action === '/process' ? 600000 : 60000),
        },
      );
      if ([400, 413, 422].includes(response.status))
        throw new BadRequestException(
          'Invalid document content or size; check the file format',
        );
      if (!response.ok) throw new Error(`upstream_${response.status}`);
      return response;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new BadGatewayException(
        'Document synchronization failed; retry is available',
      );
    }
  }
  async stage(
    id: string,
    actor: string,
    file: { buffer: Buffer; originalname: string; mimetype: string },
  ) {
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      file.originalname,
    );
    return (await (
      await this.request(id, actor, '/file', 'PUT', form)
    ).json()) as StoredDocument;
  }
  async process(id: string, actor: string) {
    return (await (
      await this.request(id, actor, '/process', 'POST')
    ).json()) as StoredDocument;
  }
  async remove(id: string, actor: string) {
    await this.request(id, actor, '', 'DELETE');
  }
  async download(id: string, actor: string) {
    return Buffer.from(
      await (await this.request(id, actor, '/file', 'GET')).arrayBuffer(),
    );
  }
}
