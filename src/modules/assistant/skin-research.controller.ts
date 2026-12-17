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
  UploadedFiles,
  Body,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Type } from 'class-transformer';
import { ConfigService } from '@nestjs/config';
import { medicalAiToken } from '../../common/utils/medical-ai-token';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiRateLimitGuard } from '../auth/guards/ai-rate-limit.guard';
import { resolveServiceTimeoutMs } from '../../common/utils/upstream-url';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

function matchesImageMagic(buffer: Buffer, mime: string): boolean {
  if (mime === 'image/png') {
    return (
      buffer.length >= 8 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mime === 'image/jpeg') {
    return (
      buffer.length >= 3 &&
      buffer[0] === 0xff &&
      buffer[1] === 0xd8 &&
      buffer[2] === 0xff
    );
  }
  if (mime === 'image/webp') {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export class SkinConversationDto {
  @IsString() @MinLength(1) @MaxLength(4000) message!: string;
  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{16,128}$/)
  conversation_id?: string;
  @IsOptional() @IsIn(['none', 'gradcam', 'gradcam++']) xai_method?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(22) top_k?: number;
}

@Controller('assistant/skin-research')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN, UserRole.DOCTOR)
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
      [actor.role === UserRole.DOCTOR ? 'clinician' : 'admin'],
      path === '/v1/agents/skin-analysis'
        ? 'ml:infer rag:read kg:read'
        : 'ml:infer',
      'Skin research is not configured',
    );
    const url = new URL(origin);
    const isProd = this.config.get<string>('NODE_ENV') === 'production';
    const localHosts = isProd
      ? ['localhost', '127.0.0.1']
      : ['localhost', '127.0.0.1', 'medical-ai'];
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      !(
        (url.protocol === 'https:' &&
          url.hostname === 'core.internal' &&
          url.pathname === '/staging-skin') ||
        (localHosts.includes(url.hostname) &&
          url.pathname === '/' &&
          ['http:', 'https:'].includes(url.protocol))
      )
    )
      throw new ServiceUnavailableException(
        'Skin research requires a local AI origin',
      );
    try {
      const timeoutMs = resolveServiceTimeoutMs(
        this.config,
        'SKIN_AI_TIMEOUT_MS',
        60000,
      );
      const response = await fetch(origin.replace(/\/$/, '') + path, {
        method: body ? 'POST' : 'GET',
        body,
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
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

  @Post('analyze')
  @UseGuards(AiRateLimitGuard)
  @Header('Cache-Control', 'no-store')
  @UseInterceptors(
    FilesInterceptor('files', 5, {
      limits: { fileSize: 10 * 1024 * 1024, files: 5, fields: 4 },
    }),
  )
  async analyze(
    @UploadedFiles() files: { buffer: Buffer; mimetype: string }[] | undefined,
    @Body() input: SkinConversationDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    if (
      !files?.length ||
      files.length > 5 ||
      files.some(
        (file) =>
          !file.buffer.length ||
          !['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype) ||
          !matchesImageMagic(file.buffer, file.mimetype),
      ) ||
      files.reduce((sum, file) => sum + file.buffer.length, 0) >
        20 * 1024 * 1024
    ) {
      throw new BadRequestException(
        'Provide 1–5 PNG/JPEG/WebP images, up to 20 MB total',
      );
    }
    const form = new FormData();
    form.append('message', input.message);
    form.append('top_k', String(input.top_k || 3));
    form.append('xai_method', input.xai_method || 'gradcam');
    if (input.conversation_id)
      form.append('conversation_id', input.conversation_id);
    for (const [index, file] of files.entries()) {
      form.append(
        'files',
        new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }),
        `image-${index}`,
      );
    }
    const result = (await (
      await this.request('/v1/agents/skin-analysis', actor, form)
    ).json()) as Record<string, unknown>;
    const skin = result.skin_analysis as Record<string, unknown> | null;
    if (
      typeof result.answer !== 'string' ||
      typeof result.conversation_id !== 'string' ||
      !/^[A-Za-z0-9_-]{16,128}$/.test(result.conversation_id) ||
      (skin && (skin.release !== 'BLOCKED' || skin.requires_review !== true))
    ) {
      throw new BadGatewayException('Invalid research Agent response');
    }
    return result;
  }

  @Post('predict')
  @UseGuards(AiRateLimitGuard)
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
      !['image/png', 'image/jpeg', 'image/webp'].includes(file.mimetype) ||
      !matchesImageMagic(file.buffer, file.mimetype)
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
