import {
  BadGatewayException,
  BadRequestException,
  Controller,
  Get,
  Header,
  Param,
  Post,
  ServiceUnavailableException,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ConfigService } from '@nestjs/config';
import { medicalAiToken } from '../../common/utils/medical-ai-token';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

@Controller('assistant/skin-research')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class SkinResearchController {
  constructor(private readonly config: ConfigService) {}

  private enabled() {
    return (
      this.config.get('SKIN_RESEARCH_ENABLED') === 'true' &&
      this.config.get('STAGING_ISOLATED') === 'true' &&
      this.config.get('DEPLOYMENT_ENVIRONMENT') === 'staging'
    );
  }

  @Get('status') status() {
    return {
      enabled: this.enabled(),
      release: 'BLOCKED',
      mode: 'research_only',
    };
  }

  private async request(
    path: string,
    actor: AuthenticatedUser,
    body?: FormData,
  ) {
    if (!this.enabled())
      throw new ServiceUnavailableException('Skin research is disabled');
    const origin = this.config.get<string>('SKIN_AI_URL');
    if (!origin)
      throw new ServiceUnavailableException('Skin research is not configured');
    const token = medicalAiToken(
      this.config,
      String(actor.id),
      ['admin'],
      'ml:infer',
      'Skin research is not configured',
    );
    const url = new URL(origin);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !(
        (url.protocol === 'https:' &&
          url.hostname === 'core.internal' &&
          url.pathname === '/staging-skin') ||
        (['localhost', '127.0.0.1'].includes(url.hostname) &&
          url.pathname === '/' &&
          ['http:', 'https:'].includes(url.protocol))
      )
    )
      throw new ServiceUnavailableException(
        'Skin research requires a local AI origin',
      );
    try {
      const response = await fetch(origin.replace(/\/$/, '') + path, {
        method: body ? 'POST' : 'GET',
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(60000),
        headers: { Authorization: `Bearer ${token}` },
      });
      if ([400, 413, 422].includes(response.status))
        throw new BadRequestException('Invalid image');
      if (!response.ok) throw new Error('upstream_unavailable');
      return response;
    } catch (error) {
      if (error instanceof BadRequestException) throw error;
      throw new BadGatewayException('Skin research unavailable');
    }
  }

  @Post('predict')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 0 },
    }),
  )
  @Header('Cache-Control', 'no-store')
  async predict(
    @UploadedFile() file: { buffer: Buffer; mimetype: string } | undefined,
    @GetUser() actor: AuthenticatedUser,
  ) {
    if (
      !file?.buffer.length ||
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype)
    )
      throw new BadRequestException('PNG, JPEG or WebP image required');
    const form = new FormData();
    form.append(
      'file',
      new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
      'research-image',
    );
    const value = (await (
      await this.request('/v1/predict', actor, form)
    ).json()) as Record<string, unknown>;
    if (value.status === 'INVALID_IMAGE')
      throw new BadRequestException(
        'Ảnh chưa đủ rõ hoặc có độ phân giải quá thấp; vui lòng chọn ảnh khác',
      );
    if (
      value.status !== 'MODEL_UNAVAILABLE' &&
      (value.status !== 'ABSTAINED' || value.abstained !== true)
    )
      throw new BadGatewayException('Research model must abstain');
    return {
      status: value.status,
      abstained: true,
      release: 'BLOCKED',
      abstention_reasons: value.abstention_reasons,
      model_name: value.model_name,
      probabilities: value.probabilities,
      gradcam_artifact_id: value.gradcam_artifact_id,
      explanation_status: value.explanation_status,
      requires_review: true,
    };
  }

  @Get('artifacts/:id')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async artifact(@Param('id') id: string, @GetUser() actor: AuthenticatedUser) {
    if (!/^[a-f0-9]{32}$/.test(id))
      throw new BadRequestException('Invalid artifact ID');
    const response = await this.request(`/v1/vision/artifacts/${id}`, actor);
    const data = Buffer.from(await response.arrayBuffer());
    if (
      response.headers.get('content-type') !== 'image/png' ||
      data.length > 5 * 1024 * 1024
    )
      throw new BadGatewayException('Invalid explanation artifact');
    return new StreamableFile(data, { type: 'image/png', length: data.length });
  }
}
