import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module';
import { ManagedDocument, ManagedDocumentSchema } from './document.schema';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { DocumentsGateway } from './documents.gateway';
@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: ManagedDocument.name, schema: ManagedDocumentSchema },
    ]),
  ],
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentsGateway],
})
export class DocumentsModule {}
