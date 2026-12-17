import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpException,
  Logger,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiRateLimitGuard } from '../auth/guards/ai-rate-limit.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import {
  resolveServiceTimeoutMs,
  resolveTrustedOrigin,
} from '../../common/utils/upstream-url';

export class AgentChatDto {
  @IsString()
  @MinLength(1)
  @MaxLength(4000)
  message!: string;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,128}$/)
  conversation_id?: string;

  @IsOptional()
  @IsString()
  @MaxLength(32)
  language?: string;
}

export class AgentConfirmDto {
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  confirmation_id!: string;

  @IsBoolean()
  confirmed!: boolean;

  @IsOptional()
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,128}$/)
  conversation_id?: string;
}

export class AgentReviewDecisionDto {
  @IsString()
  @IsIn(['approved', 'rejected', 'needs_revision'])
  decision!: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class AgentResourceIdDto {
  @IsString()
  @Matches(/^[A-Za-z0-9_-]{1,128}$/)
  id!: string;
}

/** Additive authenticated gateway. Existing assistant/business contracts are unchanged. */
@ApiTags('Agent orchestration')
@ApiBearerAuth('JWT-auth')
@UseGuards(JwtAuthGuard)
@Controller('assistant/agent')
export class AssistantAgentController {
  private readonly logger = new Logger(AssistantAgentController.name);

  constructor(private readonly config: ConfigService) {}

  private async forward(
    method: string,
    path: string,
    authorization?: string,
    body?: unknown,
  ) {
    const configured = this.config.get<string>('CARE_AGENT_ORIGIN');
    const origin = resolveTrustedOrigin(this.config, configured, {
      allowLocalHosts: ['localhost', '127.0.0.1', 'care-agent'],
      unavailableMessage: configured
        ? 'Agent requires a trusted HTTPS origin'
        : 'Agent orchestration is not configured',
    });
    const timeoutMs = resolveServiceTimeoutMs(
      this.config,
      'CARE_AGENT_TIMEOUT_MS',
      65000,
    );
    try {
      const response = await fetch(origin.origin + '/api/v1/agent' + path, {
        method,
        redirect: 'error',
        signal: AbortSignal.timeout(timeoutMs),
        headers: {
          Authorization: authorization || '',
          'Content-Type': 'application/json',
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      });
      if (response.status === 204) return;
      const data: unknown = await response.json();
      if (!response.ok)
        throw new HttpException(
          response.status === 429
            ? 'AI assistant rate limit reached. Please retry shortly.'
            : 'Agent request failed; reload state before retrying a write',
          [400, 401, 403, 404, 409, 422, 429, 503, 504].includes(
            response.status,
          )
            ? response.status
            : 502,
        );
      return data;
    } catch (error) {
      if (error instanceof HttpException) throw error;
      this.logger.warn(`Agent upstream request failed for ${method} ${path}`);
      throw new HttpException(
        'Agent unavailable; check appointment state before submitting again',
        502,
      );
    }
  }

  @Post('chat')
  @UseGuards(AiRateLimitGuard)
  chat(@Headers('authorization') auth: string, @Body() body: AgentChatDto) {
    return this.forward('POST', '/chat', auth, body);
  }

  @Post('confirm')
  @UseGuards(AiRateLimitGuard)
  confirm(
    @Headers('authorization') auth: string,
    @Body() body: AgentConfirmDto,
  ) {
    return this.forward('POST', '/confirm', auth, body);
  }

  @Get('conversations/:id')
  conversation(
    @Headers('authorization') auth: string,
    @Param() params: AgentResourceIdDto,
  ) {
    return this.forward(
      'GET',
      '/conversations/' + encodeURIComponent(params.id),
      auth,
    );
  }

  @Delete('conversations/:id')
  remove(
    @Headers('authorization') auth: string,
    @Param() params: AgentResourceIdDto,
  ) {
    return this.forward(
      'DELETE',
      '/conversations/' + encodeURIComponent(params.id),
      auth,
    );
  }

  @Get('reviews')
  @UseGuards(RolesGuard)
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  reviews(@Headers('authorization') auth: string) {
    return this.forward('GET', '/reviews', auth);
  }

  @Post('reviews/:id/decision')
  @UseGuards(RolesGuard, AiRateLimitGuard)
  @Roles(UserRole.DOCTOR, UserRole.ADMIN)
  decide(
    @Headers('authorization') auth: string,
    @Param() params: AgentResourceIdDto,
    @Body() body: AgentReviewDecisionDto,
  ) {
    return this.forward(
      'POST',
      '/reviews/' + encodeURIComponent(params.id) + '/decision',
      auth,
      body,
    );
  }
}
