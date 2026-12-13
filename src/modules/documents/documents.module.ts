import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ManagedDocument, ManagedDocumentSchema } from './document.schema';
import { DocumentsController } from './documents.controller';
import { DocumentsService } from './documents.service';
import { DocumentsGateway } from './documents.gateway';
@Module({
  imports: [
    MongooseModule.forFeature([
      { name: ManagedDocument.name, schema: ManagedDocumentSchema },
    ]),
  ],
  controllers: [DocumentsController],
  providers: [DocumentsService, DocumentsGateway],
})
export class DocumentsModule {}
