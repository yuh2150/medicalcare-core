import { Test } from '@nestjs/testing';
import { BadGatewayException } from '@nestjs/common';
import { getModelToken } from '@nestjs/mongoose';
import { NestExpressApplication } from '@nestjs/platform-express';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Model, Types } from 'mongoose';
import { spawn, ChildProcess } from 'child_process';
import { createServer } from 'net';
import { join, resolve } from 'path';
import request from 'supertest';
import { configureApp } from '../src/app.setup';
import { User } from '../src/modules/users/schemas/user.schema';
import { ManagedDocument } from '../src/modules/documents/document.schema';
import { DocumentsService } from '../src/modules/documents/documents.service';
import { DocumentsGateway } from '../src/modules/documents/documents.gateway';
import { AiRateLimitGuard } from '../src/modules/auth/guards/ai-rate-limit.guard';
import { JwtUtilService } from '../src/utils/jwt.service';
import { UserRole } from '../src/enums/user-role.enum';
import { UserStatus } from '../src/enums/user-status.enum';

type DocumentResult = {
  id: string;
  checksum: string;
  processing_status: string;
  storage_key: string;
  approval_status: string;
};
type DocumentPage = {
  data: DocumentResult[];
  pagination: { total: number; totalPages: number; hasNext: boolean };
};
function responseData<T>(response: { body: unknown }): T {
  return (response.body as { data: T }).data;
}

describe('Admin documents HTTP -> Mongo -> canonical AI -> storage/Qdrant', () => {
  let app: NestExpressApplication;
  let mongo: MongoMemoryReplSet;
  let ai: ChildProcess;
  let model: Model<ManagedDocument>;
  let service: DocumentsService;
  let gateway: DocumentsGateway;
  let admin: string;
  let customer: string;
  const content = Buffer.from(
    'Dermatology melanoma treatment evidence requires specialist review and documented clinical guidance.',
  );
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET =
      'test-documents-access-secret-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET =
      'test-documents-refresh-secret-at-least-32-characters';
    process.env.REDIS_URL = 'redis://127.0.0.1:6379';
    process.env.MEDICAL_AI_JWT_SECRET =
      'managed-document-test-secret-at-least-32-characters';
    process.env.MEDICAL_AI_JWT_ISSUER = 'managed-test';
    process.env.MEDICAL_AI_JWT_AUDIENCE = 'medical-ai-test';
    process.env.MEDICAL_AI_TENANT_ID = 'clinic-a';
    const port = await new Promise<number>((done) => {
      const server = createServer();
      server.listen(0, '127.0.0.1', () => {
        const address = server.address();
        const value = typeof address === 'object' && address ? address.port : 0;
        server.close(() => done(value));
      });
    });
    process.env.MEDICAL_AI_URL = `http://127.0.0.1:${port}`;
    const aiRoot =
      process.env.MEDICAL_AI_TEST_ROOT ||
      resolve(process.cwd(), '../medicalcare-ai');
    const python =
      process.env.MEDICAL_AI_TEST_PYTHON ||
      join(
        aiRoot,
        process.platform === 'win32'
          ? '.venv/Scripts/python.exe'
          : '.venv/bin/python',
      );
    ai = spawn(python, ['-m', 'tests.rag.managed_fixture'], {
      cwd: aiRoot,
      windowsHide: true,
      stdio: 'pipe',
      env: {
        ...process.env,
        PYTHONPATH: join(aiRoot, 'src'),
        JWT_SECRET: process.env.MEDICAL_AI_JWT_SECRET,
        JWT_ISSUER: 'managed-test',
        JWT_AUDIENCE: 'medical-ai-test',
        DEV_AUTH_BYPASS: 'false',
        MANAGED_TEST_PORT: String(port),
      },
    });
    let startupError = '';
    ai.stderr?.on('data', (data: Buffer) => {
      startupError += data.toString();
    });
    ai.on('error', (error) => {
      startupError += error.message;
    });
    let ready = false;
    for (let attempt = 0; attempt < 200; attempt++) {
      try {
        ready = (await fetch(process.env.MEDICAL_AI_URL + '/health')).ok;
      } catch {
        /* startup */
      }
      if (ready) break;
      if (ai.exitCode !== null)
        throw new Error('AI fixture failed: ' + startupError);
      await new Promise((done) => setTimeout(done, 100));
    }
    if (!ready)
      throw new Error('AI fixture startup timed out: ' + startupError);
    mongo = await MongoMemoryReplSet.create({
      binary: {
        version: '7.0.14',
        downloadDir: join(process.cwd(), '.cache/mongodb-binaries'),
      },
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    process.env.MONGO_URI = mongo.getUri('documents-e2e');
    const { AppModule } = await import('../src/app.module');
    const module = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(AiRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = module.createNestApplication<NestExpressApplication>();
    configureApp(app, { enableSwagger: false });
    await app.init();
    model = app.get(getModelToken(ManagedDocument.name));
    await model.init();
    service = app.get(DocumentsService);
    gateway = app.get(DocumentsGateway);
    const users = app.get<Model<User>>(getModelToken(User.name));
    const jwt = app.get(JwtUtilService);
    for (const role of [UserRole.ADMIN, UserRole.CUSTOMER]) {
      const id = new Types.ObjectId().toString();
      const user = await users.create({
        name: role,
        email: `${id}@example.com`,
        phone: role === UserRole.ADMIN ? '+84912345678' : '+84912345679',
        password: 'secure-document-password',
        role,
        status: UserStatus.ACTIVE,
      });
      const token = jwt.signAccessToken({
        sub: user._id.toString(),
        email: user.email,
        name: user.name,
        role,
      });
      if (role === UserRole.ADMIN) admin = token;
      else customer = token;
    }
  }, 60000);
  afterAll(async () => {
    await app?.close();
    await mongo?.stop();
    ai?.kill();
  });
  beforeEach(async () => {
    await model.deleteMany({});
  });
  const upload = (name = 'guide.txt', data = content) =>
    request(app.getHttpServer())
      .post('/api/v1/documents')
      .set('Authorization', `Bearer ${admin}`)
      .field('category', 'guideline')
      .attach('file', data, { filename: name, contentType: 'text/plain' });

  it('enforces authentication/admin on every route, format, size and input validation', async () => {
    for (const [method, path] of [
      ['get', ''],
      ['post', ''],
      ['get', '/507f1f77bcf86cd799439011'],
      ['get', '/507f1f77bcf86cd799439011/download'],
      ['patch', '/507f1f77bcf86cd799439011'],
      ['delete', '/507f1f77bcf86cd799439011'],
      ['post', '/507f1f77bcf86cd799439011/retry'],
    ] as const) {
      await request(app.getHttpServer())
        [method]('/api/v1/documents' + path)
        .expect(401);
      await request(app.getHttpServer())
        [method]('/api/v1/documents' + path)
        .set('Authorization', `Bearer ${customer}`)
        .expect(403);
    }
    await upload('bad.exe').expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/documents')
      .set('Authorization', `Bearer ${admin}`)
      .attach('file', Buffer.from('not a pdf'), {
        filename: 'bad.pdf',
        contentType: 'application/pdf',
      })
      .expect(400);
    await upload('large.txt', Buffer.alloc(20 * 1024 * 1024 + 1, 'a')).expect(
      413,
    );
    await request(app.getHttpServer())
      .get('/api/v1/documents?page=0')
      .set('Authorization', `Bearer ${admin}`)
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/documents/not-id')
      .set('Authorization', `Bearer ${admin}`)
      .expect(400);
  });

  it('uploads, rejects concurrent duplicate content, indexes, searches, updates, downloads and deletes', async () => {
    const results = await Promise.all([
      upload('guide.txt'),
      upload('renamed.txt'),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    const doc = responseData<DocumentResult>(
      results.find((r) => r.status === 201)!,
    );
    expect(doc.processing_status).toBe('pending');
    expect(doc.storage_key).toMatch(/^s3:/);
    expect(await model.findById(doc.id).lean()).not.toHaveProperty('data');
    await service.processNext();
    const detail = await request(app.getHttpServer())
      .get(`/api/v1/documents/${doc.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(responseData<DocumentResult>(detail).processing_status).toBe(
      'indexed',
    );
    expect(responseData<DocumentResult>(detail).approval_status).toBe('draft');
    const list = await request(app.getHttpServer())
      .get('/api/v1/documents?category=guideline&status=indexed&limit=1')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(responseData<DocumentPage>(list).pagination.total).toBe(1);
    await request(app.getHttpServer())
      .patch(`/api/v1/documents/${doc.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ filename: 'updated.txt', category: 'training' })
      .expect(200);
    await request(app.getHttpServer())
      .patch(`/api/v1/documents/${doc.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .send({ filename: 'updated.pdf' })
      .expect(400);
    const search = await request(app.getHttpServer())
      .get('/api/v1/documents?search=updated&category=training')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(responseData<DocumentPage>(search).data).toHaveLength(1);
    const downloaded = await request(app.getHttpServer())
      .get(`/api/v1/documents/${doc.id}/download`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(downloaded.text).toBe(content.toString());
    expect(downloaded.headers['content-disposition']).toContain('updated.txt');
    await request(app.getHttpServer())
      .delete(`/api/v1/documents/${doc.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(202);
    await service.processNext();
    expect((await model.findById(doc.id))?.processing_status).toBe('deleted');
    await request(app.getHttpServer())
      .get(`/api/v1/documents/${doc.id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(404);
    await upload('new-upload.txt').expect(201);
  });

  it('recovers failed ingestion/deletion and expired worker leases without losing catalog metadata', async () => {
    const uploaded = await upload().expect(201);
    const id = responseData<DocumentResult>(uploaded).id;
    jest
      .spyOn(gateway, 'process')
      .mockRejectedValueOnce(new Error('transient outage'));
    await service.processNext();
    expect((await model.findById(id))?.processing_status).toBe('failed');
    await request(app.getHttpServer())
      .post(`/api/v1/documents/${id}/retry`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(202);
    await model.updateOne(
      { _id: id },
      {
        $set: {
          processing_status: 'processing',
          lease_until: new Date(Date.now() - 1000),
        },
      },
    );
    await service.processNext();
    expect((await model.findById(id))?.processing_status).toBe('indexed');
    await request(app.getHttpServer())
      .delete(`/api/v1/documents/${id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(202);
    jest
      .spyOn(gateway, 'remove')
      .mockRejectedValueOnce(new Error('storage outage'));
    await service.processNext();
    expect((await model.findById(id))?.processing_status).toBe('delete_failed');
    await request(app.getHttpServer())
      .post(`/api/v1/documents/${id}/retry`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(202);
    expect((await model.findById(id))?.processing_status).toBe(
      'pending_delete',
    );
    await service.processNext();
    expect((await model.findById(id))?.deleted).toBe(true);
  });

  it('recovers interrupted uploads, preserves Vietnamese filenames and blocks deletion of active jobs', async () => {
    jest
      .spyOn(gateway, 'stage')
      .mockRejectedValueOnce(new BadGatewayException('storage unavailable'));
    await upload('Hướng dẫn.txt').expect(502);
    const failed = await model.findOne({ processing_status: 'upload_failed' });
    expect(failed?.filename).toBe('Hướng dẫn.txt');
    const recovered = await upload('Hướng dẫn.txt').expect(201);
    expect(responseData<DocumentResult>(recovered).id).toBe(
      failed!._id.toString(),
    );
    const id = responseData<DocumentResult>(recovered).id;
    await model.updateOne(
      { _id: id },
      {
        $set: {
          processing_status: 'processing',
          lease_until: new Date(Date.now() + 60000),
        },
      },
    );
    await request(app.getHttpServer())
      .delete(`/api/v1/documents/${id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(409);
    await model.updateOne(
      { _id: id },
      {
        $set: {
          processing_status: 'uploading',
          lease_until: new Date(Date.now() - 1000),
        },
      },
    );
    await service.processNext();
    expect((await model.findById(id))?.processing_status).toBe('upload_failed');
    await request(app.getHttpServer())
      .delete(`/api/v1/documents/${id}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(202);
    await service.processNext();
    expect((await model.findById(id))?.deleted).toBe(true);
  });

  it('paginates persisted documents and excludes records outside the configured tenant', async () => {
    await upload('first.txt').expect(201);
    await upload(
      'second.txt',
      Buffer.concat([content, Buffer.from(' Additional evidence.')]),
    ).expect(201);
    const first = await request(app.getHttpServer())
      .get('/api/v1/documents?limit=1&page=1')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    const second = await request(app.getHttpServer())
      .get('/api/v1/documents?limit=1&page=2')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(responseData<DocumentPage>(first).pagination).toMatchObject({
      total: 2,
      totalPages: 2,
      hasNext: true,
    });
    expect(responseData<DocumentPage>(first).data[0].id).not.toBe(
      responseData<DocumentPage>(second).data[0].id,
    );
    const hidden = responseData<DocumentPage>(second).data[0].id;
    await model.updateOne({ _id: hidden }, { $set: { tenant_id: 'clinic-b' } });
    await request(app.getHttpServer())
      .get(`/api/v1/documents/${hidden}`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(404);
    const scoped = await request(app.getHttpServer())
      .get('/api/v1/documents')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(responseData<DocumentPage>(scoped).pagination.total).toBe(1);
  });
});
