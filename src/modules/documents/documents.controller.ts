import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AiRateLimitGuard } from '../auth/guards/ai-rate-limit.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { UserRole } from '../../enums/user-role.enum';
import { GetUser } from '../../common/decorators/get-user.decorator';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { ObjectIdValidationPipe } from '../../common/pipes/object-id-validation.pipe';
import { DocumentsService, IncomingDocument } from './documents.service';
import {
  DocumentsQueryDto,
  DocumentUpdateDto,
  DocumentUploadDto,
} from './documents.dto';

@Controller('documents')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.ADMIN)
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}
  @Get() list(@Query() query: DocumentsQueryDto) {
    return this.documents.list(query);
  }
  @Post()
  @UseGuards(AiRateLimitGuard)
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: 20 * 1024 * 1024, files: 1, fields: 1 },
    }),
  )
  upload(
    @UploadedFile() file: IncomingDocument | undefined,
    @Body() input: DocumentUploadDto,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.documents.upload(file, input.category, actor);
  }
  @Get(':id') detail(@Param('id', ObjectIdValidationPipe) id: string) {
    return this.documents.detail(id);
  }
  @Get(':id/download')
  @Header('Cache-Control', 'no-store')
  @Header('X-Content-Type-Options', 'nosniff')
  async download(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() actor: AuthenticatedUser,
  ) {
    const { doc, data } = await this.documents.download(id, actor);
    return new StreamableFile(data, {
      type: doc.mime_type,
      length: data.length,
      disposition: `attachment; filename="document${doc.mime_type === 'application/pdf' ? '.pdf' : doc.mime_type === 'text/plain' ? '.txt' : '.docx'}"; filename*=UTF-8''${encodeURIComponent(doc.filename)}`,
    });
  }
  @Patch(':id') update(
    @Param('id', ObjectIdValidationPipe) id: string,
    @Body() input: DocumentUpdateDto,
  ) {
    return this.documents.update(id, input);
  }
  @Delete(':id') @HttpCode(202) remove(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.documents.remove(id, actor);
  }
  @Post(':id/retry')
  @UseGuards(AiRateLimitGuard)
  @HttpCode(202)
  retry(
    @Param('id', ObjectIdValidationPipe) id: string,
    @GetUser() actor: AuthenticatedUser,
  ) {
    return this.documents.retry(id, actor);
  }
}
