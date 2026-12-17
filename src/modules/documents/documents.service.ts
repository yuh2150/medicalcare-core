import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  OnModuleDestroy,
  OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, QueryFilter } from 'mongoose';
import { createHash, randomUUID } from 'crypto';
import { extname } from 'path';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { escapedSearch } from '../../common/utils/paginate';
import { ManagedDocument } from './document.schema';
import { DocumentsQueryDto, DocumentUpdateDto } from './documents.dto';
import { DocumentsGateway } from './documents.gateway';

export interface IncomingDocument {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
}
export const DOCUMENT_TYPES: Record<string, string> = {
  '.pdf': 'application/pdf',
  '.docx':
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.txt': 'text/plain',
};
function hasControlCharacters(value: string) {
  return Array.from(value).some(
    (char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127,
  );
}
function hasValidDocumentMagic(buffer: Buffer, expectedMime: string): boolean {
  if (expectedMime === 'application/pdf') {
    return (
      buffer.length >= 5 && buffer.subarray(0, 5).toString('ascii') === '%PDF-'
    );
  }
  if (
    expectedMime ===
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return (
      buffer.length >= 4 &&
      buffer[0] === 0x50 &&
      buffer[1] === 0x4b &&
      buffer[2] === 0x03 &&
      buffer[3] === 0x04
    );
  }
  if (expectedMime === 'text/plain') {
    if (buffer.includes(0x00)) return false;
    try {
      new TextDecoder('utf-8', { fatal: true }).decode(buffer);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}
function multipartFilename(value: string) {
  // Multipart filenames are decoded as Latin-1 by Multer/Busboy. Recover UTF-8
  // when valid, while preserving actual Latin-1 filenames from older clients.
  if (Array.from(value).every((char) => char.charCodeAt(0) <= 255)) {
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(
        Buffer.from(value, 'latin1'),
      );
    } catch {
      /* keep original */
    }
  }
  return value;
}
@Injectable()
export class DocumentsService implements OnModuleInit, OnModuleDestroy {
  private timer?: NodeJS.Timeout;
  private busy = false;
  constructor(
    @InjectModel(ManagedDocument.name)
    private readonly documents: Model<ManagedDocument>,
    private readonly gateway: DocumentsGateway,
  ) {}
  onModuleInit() {
    if (process.env.NODE_ENV !== 'test') {
      this.timer = setInterval(() => {
        void this.processNext().catch(() => undefined);
      }, 10000);
      this.timer.unref();
    }
  }
  onModuleDestroy() {
    if (this.timer) clearInterval(this.timer);
  }
  private scope() {
    return { tenant_id: this.gateway.tenant(), deleted: false };
  }
  async list(query: DocumentsQueryDto) {
    const filter: QueryFilter<ManagedDocument> = {
      ...this.scope(),
      ...(query.search ? { filename: escapedSearch(query.search) } : {}),
      ...(query.category ? { category: query.category } : {}),
      ...(query.status ? { processing_status: query.status } : {}),
    };
    const [data, total] = await Promise.all([
      this.documents
        .find(filter)
        .sort({ created_at: -1, _id: -1 })
        .skip(query.skip)
        .limit(query.limit)
        .exec(),
      this.documents.countDocuments(filter).exec(),
    ]);
    return {
      data,
      pagination: {
        page: query.page,
        limit: query.limit,
        total,
        totalPages: Math.ceil(total / query.limit),
        hasNext: query.page * query.limit < total,
        hasPrev: query.page > 1,
      },
    };
  }
  async detail(id: string) {
    const doc = await this.documents.findOne({ _id: id, ...this.scope() });
    if (!doc) throw new NotFoundException('Document not found');
    return doc;
  }
  async upload(
    file: IncomingDocument | undefined,
    category: string | undefined,
    actor: AuthenticatedUser,
  ) {
    if (
      !file ||
      !Buffer.isBuffer(file.buffer) ||
      !file.buffer.length ||
      file.buffer.length > 20 * 1024 * 1024
    )
      throw new BadRequestException(
        'A nonempty document up to 20 MB is required',
      );
    const filename = multipartFilename(file.originalname)
      .replace(/\\/g, '/')
      .split('/')
      .pop()!
      .normalize('NFC');
    const expected = DOCUMENT_TYPES[extname(filename).toLowerCase()];
    if (
      !expected ||
      file.mimetype !== expected ||
      filename.length > 255 ||
      hasControlCharacters(filename)
    )
      throw new BadRequestException(
        'Only PDF, DOCX and UTF-8 TXT documents are supported',
      );
    if (!hasValidDocumentMagic(file.buffer, expected))
      throw new BadRequestException(
        'Document contents do not match declared file type',
      );
    const checksum = createHash('sha256').update(file.buffer).digest('hex');
    const filter = { ...this.scope(), checksum };
    let doc = await this.documents.findOneAndUpdate(
      {
        ...filter,
        $or: [
          { processing_status: 'upload_failed' },
          { processing_status: 'uploading', lease_until: { $lt: new Date() } },
        ],
      },
      {
        $set: {
          processing_status: 'uploading',
          lease_until: new Date(Date.now() + 120000),
        },
      },
      { returnDocument: 'after' },
    );
    if (!doc) {
      try {
        doc = await this.documents.create({
          ...filter,
          filename,
          mime_type: expected,
          size: file.buffer.length,
          category: category?.trim() || 'general',
          uploaded_by: actor.id,
          requested_by: actor.id,
          rag_document_id: randomUUID(),
          processing_status: 'uploading',
          lease_until: new Date(Date.now() + 120000),
        });
      } catch (error) {
        if ((error as { code?: number }).code === 11000)
          throw new ConflictException(
            'This document already exists (matching SHA-256 checksum)',
          );
        throw error;
      }
    }
    try {
      const stored = await this.gateway.stage(doc.rag_document_id, actor.id, {
        ...file,
        originalname: doc.filename,
      });
      if (
        stored.checksum !== checksum ||
        stored.size !== file.buffer.length ||
        stored.mime_type !== expected
      )
        throw new BadRequestException('Stored document integrity mismatch');
      return await this.documents.findByIdAndUpdate(
        doc._id,
        {
          $set: {
            storage_key: stored.storage_key,
            processing_status: 'pending',
          },
          $unset: { lease_until: 1, last_error: 1 },
        },
        { returnDocument: 'after' },
      );
    } catch (error) {
      await this.documents.updateOne(
        { _id: doc._id },
        {
          $set: {
            processing_status: 'upload_failed',
            last_error: 'Upload failed; upload the same file again to retry',
          },
          $unset: { lease_until: 1 },
        },
      );
      throw error;
    }
  }
  async update(id: string, input: DocumentUpdateDto) {
    const doc = await this.detail(id);
    if (
      ['pending_delete', 'deleting', 'delete_failed'].includes(
        doc.processing_status,
      )
    )
      throw new ConflictException('Document deletion is in progress');
    // Display metadata only: immutable source identity, storage and vector payloads do not change.
    const filename = input.filename?.trim();
    if (
      filename !== undefined &&
      (!filename ||
        /[/\\]/.test(filename) ||
        hasControlCharacters(filename) ||
        Buffer.from(filename).toString('utf8') !== filename ||
        extname(filename).toLowerCase() !== extname(doc.filename).toLowerCase())
    )
      throw new BadRequestException(
        'Keep the original file extension and use a valid file name',
      );
    const updated = await this.documents.findOneAndUpdate(
      {
        _id: id,
        ...this.scope(),
        processing_status: {
          $nin: ['pending_delete', 'deleting', 'delete_failed'],
        },
      },
      {
        $set: {
          ...(filename ? { filename } : {}),
          ...(input.category !== undefined
            ? { category: input.category.trim() || 'general' }
            : {}),
        },
      },
      { returnDocument: 'after', runValidators: true },
    );
    if (!updated)
      throw new ConflictException('Document status changed; refresh and retry');
    return updated;
  }
  async download(id: string, actor: AuthenticatedUser) {
    const doc = await this.detail(id);
    if (
      !doc.storage_key ||
      ['pending_delete', 'deleting', 'delete_failed'].includes(
        doc.processing_status,
      )
    )
      throw new ConflictException('Document is unavailable for download');
    return {
      doc,
      data: await this.gateway.download(doc.rag_document_id, actor.id),
    };
  }
  async remove(id: string, actor: AuthenticatedUser) {
    await this.detail(id);
    const doc = await this.documents.findOneAndUpdate(
      {
        _id: id,
        ...this.scope(),
        $or: [
          {
            processing_status: {
              $nin: ['processing', 'uploading', 'deleting'],
            },
          },
          { lease_until: { $lt: new Date() } },
        ],
      },
      {
        $set: {
          processing_status: 'pending_delete',
          attempts: 0,
          requested_by: actor.id,
        },
        $unset: { last_error: 1, lease_until: 1 },
      },
      { returnDocument: 'after' },
    );
    if (!doc)
      throw new ConflictException(
        'Document is busy; retry deletion after processing finishes',
      );
    return doc;
  }
  async retry(id: string, actor: AuthenticatedUser) {
    const prior = await this.detail(id);
    if (!['failed', 'delete_failed'].includes(prior.processing_status))
      throw new ConflictException('Only failed jobs can be retried');
    const doc = await this.documents.findOneAndUpdate(
      { _id: id, ...this.scope(), processing_status: prior.processing_status },
      {
        $set: {
          requested_by: actor.id,
          processing_status:
            prior.processing_status === 'delete_failed'
              ? 'pending_delete'
              : 'pending',
        },
        $unset: { last_error: 1, lease_until: 1 },
      },
      { returnDocument: 'after' },
    );
    if (!doc)
      throw new ConflictException('Document status changed; refresh and retry');
    return doc;
  }
  async processNext() {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.documents.updateMany(
        {
          ...this.scope(),
          processing_status: 'uploading',
          lease_until: { $lt: new Date() },
        },
        {
          $set: {
            processing_status: 'upload_failed',
            last_error:
              'Upload was interrupted; upload the same file again to retry',
          },
          $unset: { lease_until: 1 },
        },
      );
      const doc = await this.documents.findOneAndUpdate(
        {
          ...this.scope(),
          $or: [
            { processing_status: { $in: ['pending', 'pending_delete'] } },
            {
              processing_status: { $in: ['processing', 'deleting'] },
              lease_until: { $lt: new Date() },
            },
          ],
        },
        [
          {
            $set: {
              processing_status: {
                $cond: [
                  {
                    $in: ['$processing_status', ['pending_delete', 'deleting']],
                  },
                  'deleting',
                  'processing',
                ],
              },
              lease_until: new Date(Date.now() + 35 * 60000),
              attempts: { $add: ['$attempts', 1] },
            },
          },
        ],
        {
          returnDocument: 'after',
          sort: { updated_at: 1 },
          updatePipeline: true,
        },
      );
      if (!doc) return;
      const deleting = doc.processing_status === 'deleting';
      const owned = {
        _id: doc._id,
        processing_status: doc.processing_status,
        lease_until: doc.lease_until,
      };
      try {
        if (deleting) {
          await this.gateway.remove(
            doc.rag_document_id,
            doc.requested_by || doc.uploaded_by,
          );
          await this.documents.updateOne(owned, {
            $set: { processing_status: 'deleted', deleted: true },
            $unset: { storage_key: 1, last_error: 1, lease_until: 1 },
          });
        } else {
          const result = await this.gateway.process(
            doc.rag_document_id,
            doc.requested_by || doc.uploaded_by,
          );
          if (
            result.processing_status !== 'indexed' ||
            result.checksum !== doc.checksum
          )
            throw new Error('Invalid ingestion result');
          await this.documents.updateOne(owned, {
            $set: {
              processing_status: 'indexed',
              approval_status: result.approval_status,
            },
            $unset: { last_error: 1, lease_until: 1 },
          });
        }
      } catch {
        await this.documents.updateOne(owned, {
          $set: {
            processing_status: deleting ? 'delete_failed' : 'failed',
            last_error:
              'Synchronization failed; retry or check the ingestion service',
          },
          $unset: { lease_until: 1 },
        });
      }
    } finally {
      this.busy = false;
    }
  }
}
