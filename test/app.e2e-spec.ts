import { getConnectionToken, getModelToken } from '@nestjs/mongoose';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Test, TestingModule } from '@nestjs/testing';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection, Model, Types } from 'mongoose';
import { join } from 'path';
import request from 'supertest';
import { gzipSync } from 'zlib';
import { configureApp } from '../src/app.setup';
import { createApiDocument } from '../src/common/openapi';
import { provisionIndexes } from '../src/config/indexes';
import { AppointmentStatus } from '../src/enums/appointment-status.enum';
import { DoctorStatus } from '../src/enums/doctor-status.enum';
import { UserRole } from '../src/enums/user-role.enum';
import { UserStatus } from '../src/enums/user-status.enum';
import { AppointmentsRepository } from '../src/modules/appointments/repositories/appointments.repository';
import { Appointment } from '../src/modules/appointments/schemas/appointment.schema';
import { AuthRateLimitGuard } from '../src/modules/auth/guards/auth-rate-limit.guard';
import {
  Article,
  AuditEvent,
  Contact,
  Media,
  Order,
} from '../src/modules/content/content.schemas';
import { Doctor } from '../src/modules/doctors/schemas/doctor.schema';
import { Plan } from '../src/modules/plans/schemas/plan.schema';
import { User, UserDocument } from '../src/modules/users/schemas/user.schema';
import { JwtUtilService } from '../src/utils/jwt.service';

describe('Medical Care API (e2e)', () => {
  let doctorModel: Model<Doctor>;
  const futureDate = new Date(Date.now() + 7 * 86400000)
    .toISOString()
    .slice(0, 10);
  let app: NestExpressApplication;
  let replSet: MongoMemoryReplSet;
  let userModel: Model<User>;
  let planModel: Model<Plan>;
  let appointmentModel: Model<Appointment>;
  let jwtUtilService: JwtUtilService;
  let appointmentsRepository: AppointmentsRepository;

  const doctorId = new Types.ObjectId();
  const otherDoctorId = new Types.ObjectId();

  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.JWT_ACCESS_SECRET =
      'test-access-secret-with-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET =
      'test-refresh-secret-with-at-least-32-characters';
    process.env.REDIS_URL = 'redis://127.0.0.1:6379';
    replSet = await MongoMemoryReplSet.create({
      binary: {
        version: '7.0.14',
        downloadDir: join(process.cwd(), '.cache', 'mongodb-binaries'),
      },
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    process.env.MONGO_URI = replSet.getUri('medicalcare-e2e');
    const { AppModule } = await import('../src/app.module');

    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    })
      .overrideGuard(AuthRateLimitGuard)
      .useValue({ canActivate: () => true })
      .compile();
    app = moduleFixture.createNestApplication<NestExpressApplication>();
    configureApp(app, { enableSwagger: false });
    await app.listen(0, '127.0.0.1');

    userModel = app.get<Model<User>>(getModelToken(User.name));
    planModel = app.get<Model<Plan>>(getModelToken(Plan.name));
    appointmentModel = app.get<Model<Appointment>>(
      getModelToken(Appointment.name),
    );
    doctorModel = app.get<Model<Doctor>>(getModelToken(Doctor.name));
    jwtUtilService = app.get(JwtUtilService);
    appointmentsRepository = app.get(AppointmentsRepository);
    await Promise.all([
      planModel.syncIndexes(),
      appointmentModel.syncIndexes(),
    ]);
  }, 60_000);

  afterAll(async () => {
    await app?.close();
    const originalWarn = console.warn;
    const warnSpy = jest
      .spyOn(console, 'warn')
      .mockImplementation((message?: unknown, ...optionalParams: unknown[]) => {
        const values = [message, ...optionalParams];
        const isReplicaSetTeardownReset = values.some(
          (value) =>
            value instanceof Error && value.message.includes('ECONNRESET'),
        );
        if (!isReplicaSetTeardownReset) {
          originalWarn(...values);
        }
      });

    try {
      await replSet?.stop();
    } finally {
      warnSpy.mockRestore();
    }
  });

  async function createUser(role: UserRole): Promise<UserDocument> {
    const id = new Types.ObjectId().toString();
    return userModel.create({
      name: `${role}-${id}`,
      email: `${id}@example.com`,
      phone: `+849${Math.floor(Math.random() * 900000000 + 100000000)}`,
      password: 'e2e-secure-password',
      role,
      status: UserStatus.ACTIVE,
    });
  }

  function tokenFor(user: UserDocument): string {
    return jwtUtilService.signAccessToken({
      sub: user._id.toString(),
      email: user.email,
      role: user.role,
      name: user.name,
    });
  }

  function idOf(document: { _id: Types.ObjectId }): string {
    return document._id.toString();
  }

  function asRecord(value: unknown): Record<string, unknown> {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error('Expected an object response body');
    }
    return value as Record<string, unknown>;
  }

  function responseData(response: { body: unknown }): Record<string, unknown> {
    const body = asRecord(response.body);
    return asRecord(body.data);
  }

  async function createPlan(slots = ['09:00-10:00', '10:00-11:00']) {
    return planModel.create({
      doctorId,
      date: new Date(futureDate),
      timeSlots: slots.map((time) => ({ time, isBooked: false })),
    });
  }

  beforeEach(async () => {
    await Promise.all([
      appointmentModel.deleteMany({}),
      planModel.deleteMany({}),
      userModel.deleteMany({}),
      doctorModel.deleteMany({}),
    ]);
    await doctorModel.create({
      _id: doctorId,
      name: 'Test Doctor',
      specialtyId: new Types.ObjectId(),
      academicTitle: 'Bác sĩ',
      academicDegree: 'Bác sĩ Y khoa',
      status: DoctorStatus.ACTIVE,
    });
  });

  it('uses the production prefix and returns 400 for invalid Mongo IDs', async () => {
    const customer = await createUser(UserRole.CUSTOMER);
    const token = tokenFor(customer);

    await request(app.getHttpServer())
      .get('/api/v1/')
      .expect(200)
      .expect((response) => {
        expect(asRecord(response.body).success).toBe(true);
      });
    await request(app.getHttpServer())
      .get('/api/v1/appointments/not-an-object-id')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });

  it('H03/H04/M07 publishes the actual envelope and paginated collection contract in OpenAPI', () => {
    const document = createApiDocument(app);
    expect(document.servers?.[0].url).not.toMatch(/\/api\/v1\/?$/);
    for (const endpoint of [
      '/doctors',
      '/specialists',
      '/specialties',
      '/appointments',
      '/users',
      '/plans',
      '/articles',
      '/orders',
      '/images',
    ]) {
      const response =
        document.paths['/api/v1' + endpoint]?.get?.responses['200'];
      expect(response).toBeDefined();
      const schema: unknown =
        response && !('$ref' in response)
          ? response.content?.['application/json']?.schema
          : undefined;
      const outer = asRecord(schema);
      expect(outer.required).toEqual(['success', 'data', 'timestamp', 'path']);
      const data = asRecord(asRecord(outer.properties).data);
      expect(data.required).toEqual(['data', 'pagination']);
      expect(asRecord(asRecord(data.properties).data).type).toBe('array');
    }
    const file =
      document.paths['/api/v1/images/{id}/file']?.get?.responses['200'];
    expect(
      file && !('$ref' in file) && file.content?.['image/png'],
    ).toBeDefined();
    expect(
      file && !('$ref' in file) && file.content?.['application/json'],
    ).toBeUndefined();
    expect(
      document.paths['/api/v1/plans/{id}']?.delete?.responses['204'],
    ).not.toHaveProperty('content');
    expect(document.paths['/api/v1/doctors']?.get?.security).toBeUndefined();
  });

  it('prevents appointment IDOR and does not serialize password or refresh token', async () => {
    const [owner, otherCustomer, admin] = await Promise.all([
      createUser(UserRole.CUSTOMER),
      createUser(UserRole.CUSTOMER),
      createUser(UserRole.ADMIN),
    ]);
    const appointment = await appointmentModel.create({
      doctorId,
      customerId: owner._id,
      date: new Date(futureDate),
      timeSlot: '09:00-10:00',
      status: AppointmentStatus.PENDING,
    });

    await request(app.getHttpServer())
      .get(`/api/v1/appointments/${idOf(appointment)}`)
      .set('Authorization', `Bearer ${tokenFor(otherCustomer)}`)
      .expect(403);
    await request(app.getHttpServer())
      .get(`/api/v1/users/${idOf(owner)}`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .expect(200)
      .expect((response) => {
        const data = responseData(response);
        expect(data.password).toBeUndefined();
        expect(data.refreshToken).toBeUndefined();
      });
  });

  it('rejects a plan that does not match the appointment doctor, date, and slot', async () => {
    const customer = await createUser(UserRole.CUSTOMER);
    const plan = await createPlan();

    await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .send({
        doctorId: otherDoctorId.toString(),
        planId: idOf(plan),
        date: futureDate,
        timeSlot: '09:00-10:00',
      })
      .expect(400);
  });

  it('allows only one concurrent booking for a plan slot', async () => {
    const [firstCustomer, secondCustomer] = await Promise.all([
      createUser(UserRole.CUSTOMER),
      createUser(UserRole.CUSTOMER),
    ]);
    const plan = await createPlan(['09:00-10:00']);
    const payload = {
      doctorId: doctorId.toString(),
      planId: idOf(plan),
      date: futureDate,
      timeSlot: '09:00-10:00',
    };

    const responses = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${tokenFor(firstCustomer)}`)
        .send(payload),
      request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', `Bearer ${tokenFor(secondCustomer)}`)
        .send(payload),
    ]);

    expect(responses.map((response) => response.status).sort()).toEqual([
      201, 409,
    ]);
    expect(await appointmentModel.countDocuments()).toBe(1);
  });

  it('rolls back the slot reservation when appointment persistence fails', async () => {
    const customer = await createUser(UserRole.CUSTOMER);
    const plan = await createPlan(['09:00-10:00']);
    const createSpy = jest
      .spyOn(appointmentsRepository, 'create')
      .mockRejectedValueOnce(new Error('database write failed'));

    await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .send({
        doctorId: doctorId.toString(),
        planId: idOf(plan),
        date: futureDate,
        timeSlot: '09:00-10:00',
      })
      .expect(500);

    const updatedPlan = await planModel.findById(plan._id).lean();
    expect(updatedPlan?.timeSlots[0].isBooked).toBe(false);
    createSpy.mockRestore();
  });

  it('moves and releases plan slots atomically when an appointment is updated and deleted', async () => {
    const [customer, admin] = await Promise.all([
      createUser(UserRole.CUSTOMER),
      createUser(UserRole.ADMIN),
    ]);
    const plan = await createPlan();
    const created = await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', `Bearer ${tokenFor(customer)}`)
      .send({
        doctorId: doctorId.toString(),
        planId: idOf(plan),
        date: futureDate,
        timeSlot: '09:00-10:00',
      })
      .expect(201);
    const appointmentId = responseData(created).id;
    if (typeof appointmentId !== 'string') {
      throw new Error('Expected created appointment ID');
    }

    await request(app.getHttpServer())
      .put(`/api/v1/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .send({ timeSlot: '10:00-11:00' })
      .expect(200);
    let updatedPlan = await planModel.findById(plan._id).lean();
    expect(updatedPlan?.timeSlots.map((slot) => slot.isBooked)).toEqual([
      false,
      true,
    ]);

    await request(app.getHttpServer())
      .delete(`/api/v1/appointments/${appointmentId}`)
      .set('Authorization', `Bearer ${tokenFor(admin)}`)
      .expect(204);
    updatedPlan = await planModel.findById(plan._id).lean();
    expect(updatedPlan?.timeSlots.every((slot) => !slot.isBooked)).toBe(true);
  });
  it('H06 protects booked plans and preserves cancellation notes', async () => {
    const customer = await createUser(UserRole.CUSTOMER),
      admin = await createUser(UserRole.ADMIN),
      plan = await createPlan();
    const created = await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .send({
        doctorId: doctorId.toString(),
        planId: idOf(plan),
        date: futureDate,
        timeSlot: '09:00-10:00',
        notes: 'Original patient notes',
      })
      .expect(201);
    const id = responseData(created).id as string;
    await request(app.getHttpServer())
      .delete('/api/v1/plans/' + idOf(plan))
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .expect(409);
    await request(app.getHttpServer())
      .put('/api/v1/plans/' + idOf(plan))
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .send({ timeSlots: [{ time: '10:00-11:00' }] })
      .expect(409);
    await request(app.getHttpServer())
      .put('/api/v1/appointments/' + id + '/cancel')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .send({ reason: 'Patient cancellation' })
      .expect(200);
    const stored = await appointmentModel.findById(id);
    expect(stored?.notes).toBe('Original patient notes');
    expect(stored?.cancelReason).toBe('Patient cancellation');
    expect((await planModel.findById(plan._id))?.timeSlots[0].isBooked).toBe(
      false,
    );
  });

  it('H07 rejects missing plans, invalid references, past dates and malformed slots', async () => {
    const customer = await createUser(UserRole.CUSTOMER),
      plan = await createPlan();
    const base = {
      doctorId: doctorId.toString(),
      planId: idOf(plan),
      date: futureDate,
      timeSlot: '09:00-10:00',
    };
    for (const payload of [
      { ...base, planId: undefined },
      { ...base, doctorId: new Types.ObjectId().toString() },
      { ...base, date: '2000-01-01' },
      { ...base, timeSlot: '99:99-00:00' },
    ]) {
      await request(app.getHttpServer())
        .post('/api/v1/appointments')
        .set('Authorization', 'Bearer ' + tokenFor(customer))
        .send(payload)
        .expect(400);
    }
    expect(await appointmentModel.countDocuments()).toBe(0);
  });

  it('H08 reads legacy dangling references without crashing the entire page', async () => {
    const admin = await createUser(UserRole.ADMIN),
      customer = await createUser(UserRole.CUSTOMER);
    const legacy = await appointmentModel.create({
      doctorId: new Types.ObjectId(),
      customerId: customer._id,
      date: new Date(futureDate),
      timeSlot: '09:00-10:00',
      status: AppointmentStatus.PENDING,
    });
    await request(app.getHttpServer())
      .get('/api/v1/appointments/' + idOf(legacy))
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/appointments?page=1&limit=1')
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .expect(200)
      .expect((response) => {
        expect(responseData(response).pagination).toMatchObject({
          total: 1,
          limit: 1,
        });
      });
  });

  it('H05/M01 uses public availability without patient IDs and books a date-only plan', async () => {
    const customer = await createUser(UserRole.CUSTOMER),
      admin = await createUser(UserRole.ADMIN);
    const plan = await request(app.getHttpServer())
      .post('/api/v1/plans')
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .send({
        doctorId: doctorId.toString(),
        date: futureDate,
        timeSlots: [{ time: '09:00-10:00' }],
      })
      .expect(201);
    const planId = responseData(plan)._id as string;
    await request(app.getHttpServer())
      .get('/api/v1/doctors/' + doctorId.toString() + '/schedule')
      .expect(200)
      .expect((response) => {
        expect(JSON.stringify(response.body)).not.toContain('bookedBy');
      });
    await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .send({
        doctorId: doctorId.toString(),
        planId,
        date: futureDate,
        timeSlot: '09:00-10:00',
      })
      .expect(201);
    await request(app.getHttpServer())
      .get('/api/v1/appointments/customer/' + idOf(customer))
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .expect(200);
    await request(app.getHttpServer())
      .get('/api/v1/appointments')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .expect(403);
  });

  it('M07 paginates and filters users on the server and rejects unbounded page sizes', async () => {
    const admin = await createUser(UserRole.ADMIN);
    await createUser(UserRole.CUSTOMER);
    await createUser(UserRole.CUSTOMER);
    const query = (page: number) =>
      request(app.getHttpServer())
        .get('/api/v1/users?role=customer&limit=1&page=' + page)
        .set('Authorization', 'Bearer ' + tokenFor(admin));
    const first = await query(1).expect(200),
      second = await query(2).expect(200);
    expect(responseData(first).pagination).toMatchObject({
      total: 2,
      hasNext: true,
    });
    expect(responseData(second).pagination).toMatchObject({
      total: 2,
      hasNext: false,
    });
    expect(responseData(first).data).not.toEqual(responseData(second).data);
    await request(app.getHttpServer())
      .get('/api/v1/users?limit=1001')
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .expect(400);
  });
  it('M09 provisions indexes additively, supports read-only planning and preserves data', async () => {
    const customer = await createUser(UserRole.CUSTOMER);
    const connection = app.get<Connection>(getConnectionToken());
    await appointmentModel.collection.dropIndex(
      'appointment_active_slot_unique_v2',
    );
    await appointmentModel.collection.createIndex(
      { notes: 1 },
      { name: 'additional_operator_index' },
    );
    expect(await provisionIndexes(connection)).toContain(
      'appointments.appointment_active_slot_unique_v2',
    );
    await provisionIndexes(connection, true);
    expect(await provisionIndexes(connection)).toEqual([]);
    expect(
      (await appointmentModel.collection.indexes()).some(
        (index) => index.name === 'additional_operator_index',
      ),
    ).toBe(true);
    expect(await userModel.findById(customer._id)).not.toBeNull();
  });
  it('P4 persists contact submissions, restricts access and records actual mutations', async () => {
    const admin = await createUser(UserRole.ADMIN),
      customer = await createUser(UserRole.CUSTOMER);
    const payload = {
      name: 'Audit Contact',
      email: 'audit-contact@example.com',
      phone: '0901234567',
      subject: 'Need an appointment',
      message: 'Please contact me',
    };
    const result = await request(app.getHttpServer())
      .post('/api/v1/contacts')
      .send(payload)
      .expect(201);
    const id = responseData(result).id;
    expect(
      await app.get<Model<Contact>>(getModelToken(Contact.name)).findById(id),
    ).toMatchObject({ email: payload.email });
    await request(app.getHttpServer()).get('/api/v1/contacts').expect(401);
    await request(app.getHttpServer())
      .get('/api/v1/contacts')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .expect(403);
    const list = await request(app.getHttpServer())
      .get('/api/v1/contacts?search=Audit')
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .expect(200);
    expect(responseData(list).data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id })]),
    );
    const events = await app
      .get<Model<AuditEvent>>(getModelToken(AuditEvent.name))
      .find({ entity: 'contacts', level: 'success' })
      .lean();
    expect(events.length).toBeGreaterThan(0);
    expect(JSON.stringify(events)).not.toContain(payload.message);
  });
  it('P4 persists article edits and soft deletion without losing stored content', async () => {
    const admin = await createUser(UserRole.ADMIN),
      auth = 'Bearer ' + tokenFor(admin);
    const result = await request(app.getHttpServer())
      .post('/api/v1/articles')
      .set('Authorization', auth)
      .send({
        title: 'Audit article',
        slug: 'audit-' + new Types.ObjectId().toString(),
        content: '<p>Original</p>',
        tags: ['health'],
      })
      .expect(201);
    const id = String(responseData(result).id);
    await request(app.getHttpServer())
      .put('/api/v1/articles/' + id)
      .set('Authorization', auth)
      .send({ content: '<p>Edited</p>', status: 'published' })
      .expect(200);
    const list = await request(app.getHttpServer())
      .get('/api/v1/articles?status=published')
      .set('Authorization', auth)
      .expect(200);
    expect(responseData(list).data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id, content: '<p>Edited</p>' }),
      ]),
    );
    await request(app.getHttpServer())
      .delete('/api/v1/articles/' + id)
      .set('Authorization', auth)
      .expect(204);
    expect(
      await app.get<Model<Article>>(getModelToken(Article.name)).findById(id),
    ).toMatchObject({
      content: '<p>Edited</p>',
      status: 'archived',
    });
    expect(
      (await app.get<Model<Article>>(getModelToken(Article.name)).findById(id))
        ?.deletedAt,
    ).toBeInstanceOf(Date);
  });
  it('P4 stores binary images, serves MIME safely and rejects SVG/spoofed/oversized uploads', async () => {
    const admin = await createUser(UserRole.ADMIN),
      auth = 'Bearer ' + tokenFor(admin);
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jK1kAAAAASUVORK5CYII=',
      'base64',
    );
    await request(app.getHttpServer())
      .post('/api/v1/images')
      .attach('file', png, { filename: 'a.png', contentType: 'image/png' })
      .expect(401);
    const result = await request(app.getHttpServer())
      .post('/api/v1/images')
      .set('Authorization', auth)
      .attach('file', png, { filename: 'a.png', contentType: 'image/png' })
      .expect(201);
    const data = responseData(result),
      id = String(data.id);
    expect(data).not.toHaveProperty('data');
    const binary = await request(app.getHttpServer())
      .get(String(data.url))
      .expect(200)
      .expect('Content-Type', /^image[/]png/)
      .expect('X-Content-Type-Options', 'nosniff');
    expect(binary.body as unknown).toEqual(png);
    expect(
      Buffer.from(
        (await app
          .get<Model<Media>>(getModelToken(Media.name))
          .findById(id)
          .select('+data'))!.data,
      ),
    ).toEqual(png);
    await request(app.getHttpServer())
      .post('/api/v1/images')
      .set('Authorization', auth)
      .attach('file', Buffer.from('<svg onload="alert(1)"/>'), {
        filename: 'a.svg',
        contentType: 'image/svg+xml',
      })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/images')
      .set('Authorization', auth)
      .attach('file', png, { filename: 'a.jpg', contentType: 'image/jpeg' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/images')
      .set('Authorization', auth)
      .attach('file', Buffer.alloc(5 * 1024 * 1024 + 1), {
        filename: 'big.png',
        contentType: 'image/png',
      })
      .expect(413);
  });
  it('M10 exposes only published articles publicly and keeps admin content private', async () => {
    const admin = await createUser(UserRole.ADMIN);
    const auth = 'Bearer ' + tokenFor(admin);
    const prefix = new Types.ObjectId().toString();
    const ids: Record<string, string> = {};
    for (const status of ['draft', 'published', 'archived']) {
      const created = await request(app.getHttpServer())
        .post('/api/v1/articles')
        .set('Authorization', auth)
        .send({
          title: prefix + status,
          slug: prefix + '-' + status,
          content: '<p>Persisted content</p>',
          status,
        })
        .expect(201);
      ids[status] = String(responseData(created).id);
    }
    const list = responseData(
      await request(app.getHttpServer())
        .get('/api/v1/news?search=' + prefix + '&limit=1')
        .expect(200),
    );
    expect(list.pagination).toMatchObject({ total: 1, limit: 1 });
    expect(list.data).toEqual([expect.objectContaining({ id: ids.published })]);
    expect(JSON.stringify(list)).not.toContain('authorId');
    expect(JSON.stringify(list)).not.toContain('Persisted content');
    for (const status of ['draft', 'archived'])
      await request(app.getHttpServer())
        .get('/api/v1/news/' + ids[status])
        .expect(404);
    const detail = responseData(
      await request(app.getHttpServer())
        .get('/api/v1/news/' + ids.published)
        .expect(200),
    );
    expect(detail.content).toBe('<p>Persisted content</p>');
    await request(app.getHttpServer())
      .get('/api/v1/news?status=draft')
      .expect(400);
    await request(app.getHttpServer()).get('/api/v1/articles').expect(401);
    await request(app.getHttpServer())
      .delete('/api/v1/articles/' + ids.published)
      .set('Authorization', auth)
      .expect(204);
    await request(app.getHttpServer())
      .get('/api/v1/news/' + ids.published)
      .expect(404);
    const stored = await app
      .get<Model<Article>>(getModelToken(Article.name))
      .findById(ids.published);
    expect(stored?.content).toBe('<p>Persisted content</p>');
  });
  it('P4 calculates order totals server-side, validates references and feeds dashboard', async () => {
    const admin = await createUser(UserRole.ADMIN),
      patient = await createUser(UserRole.CUSTOMER),
      auth = 'Bearer ' + tokenFor(admin);
    const input = {
      patientId: idOf(patient),
      doctorId: doctorId.toString(),
      type: 'consultation',
      items: [{ name: 'Consultation', quantity: 2, price: 125000 }],
      paymentStatus: 'paid',
    };
    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', auth)
      .send({ ...input, totalAmount: 1 })
      .expect(400);
    await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', auth)
      .send({ ...input, patientId: new Types.ObjectId().toString() })
      .expect(400);
    const result = await request(app.getHttpServer())
      .post('/api/v1/orders')
      .set('Authorization', auth)
      .send(input)
      .expect(201);
    const id = String(responseData(result).id);
    expect(responseData(result)).toMatchObject({
      totalAmount: 250000,
      patientName: patient.name,
    });
    expect(
      await app.get<Model<Order>>(getModelToken(Order.name)).findById(id),
    ).toMatchObject({ totalAmount: 250000 });
    const stats = responseData(
      await request(app.getHttpServer())
        .get('/api/v1/dashboard/stats')
        .set('Authorization', auth)
        .expect(200),
    );
    expect(stats.revenue).toMatchObject({ total: 250000 });
    const chart = responseData(
      await request(app.getHttpServer())
        .get('/api/v1/dashboard/chart')
        .set('Authorization', auth)
        .expect(200),
    );
    expect(chart.series).toEqual(
      expect.arrayContaining([expect.objectContaining({ revenue: 250000 })]),
    );
    await request(app.getHttpServer())
      .patch('/api/v1/orders/' + id + '/status')
      .set('Authorization', auth)
      .send({ status: 'completed' })
      .expect(200);
    await request(app.getHttpServer())
      .put('/api/v1/orders/' + id)
      .set('Authorization', auth)
      .send({ items: [{ name: 'Changed', quantity: 1, price: 0 }] })
      .expect(400);
  });
  it('H02/H09 rotates real refresh tokens, rejects replay and role escalation', async () => {
    const email = new Types.ObjectId().toString() + '@example.com';
    const registered = await request(app.getHttpServer())
      .post('/api/v1/auth/register')
      .send({
        name: 'Session regression',
        email,
        phone: '0901234567',
        password: 'StrongPassword123!',
      })
      .expect(201);
    const first = responseData(registered);
    const storedUser = await userModel
      .findById(String(asRecord(first.user).id))
      .select('+password');
    expect(storedUser).not.toBeNull();
    const firstPasswordHash = storedUser!.password;
    expect(firstPasswordHash).not.toBe('StrongPassword123!');
    storedUser!.name = 'Profile saved without changing credentials';
    await storedUser!.save();
    expect(storedUser!.password).toBe(firstPasswordHash);
    expect(asRecord(first.user).role).toBe('customer');
    expect(asRecord(first.user).phone).toBe('+84901234567');
    const rotations = await Promise.all([
      request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: first.refreshToken }),
      request(app.getHttpServer())
        .post('/api/v1/auth/refresh')
        .send({ refreshToken: first.refreshToken }),
    ]);
    expect(rotations.map((response) => response.status).sort()).toEqual([
      200, 401,
    ]);
    const refreshed = responseData(
      rotations.find((response) => response.status === 200)!,
    );
    expect(refreshed.refreshToken).not.toBe(first.refreshToken);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: first.refreshToken })
      .expect(401);
    await request(app.getHttpServer())
      .put('/api/v1/auth/profile')
      .set('Authorization', 'Bearer ' + String(refreshed.accessToken))
      .send({ role: 'admin' })
      .expect(400);
    await request(app.getHttpServer())
      .put('/api/v1/auth/profile')
      .set('Authorization', 'Bearer ' + String(refreshed.accessToken))
      .send({ name: 'Updated Name' })
      .expect(200);
    const login = responseData(
      await request(app.getHttpServer())
        .post('/api/v1/auth/login')
        .send({ email, password: 'StrongPassword123!' })
        .expect(200),
    );
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: refreshed.refreshToken })
      .expect(401);
    await request(app.getHttpServer())
      .post('/api/v1/auth/logout')
      .set('Authorization', 'Bearer ' + String(login.accessToken))
      .expect(200);
    await request(app.getHttpServer())
      .post('/api/v1/auth/refresh')
      .send({ refreshToken: login.refreshToken })
      .expect(401);
  });
  it('M01 rejects impossible calendar dates and timestamp plan payloads', async () => {
    const admin = await createUser(UserRole.ADMIN),
      auth = 'Bearer ' + tokenFor(admin);
    for (const date of ['2027-02-30', '2027-01-01T23:00:00-05:00'])
      await request(app.getHttpServer())
        .post('/api/v1/plans')
        .set('Authorization', auth)
        .send({
          doctorId: doctorId.toString(),
          date,
          timeSlots: [{ time: '09:00-10:00' }],
        })
        .expect(400);
  });
  it('H09 rejects duplicates of legacy phone aliases without rewriting unrelated stored records', async () => {
    const legacy = await createUser(UserRole.CUSTOMER);
    const other = await createUser(UserRole.CUSTOMER);
    const admin = await createUser(UserRole.ADMIN);
    await userModel.collection.updateOne(
      { _id: legacy._id },
      { $set: { phone: '84912345678' } },
    );
    for (const phone of ['0912345678', '84912345678', '+84912345678']) {
      await request(app.getHttpServer())
        .post('/api/v1/auth/register')
        .send({
          name: 'Duplicate phone',
          email: new Types.ObjectId().toString() + '@example.com',
          phone,
          password: 'StrongPassword123!',
        })
        .expect(409);
    }
    await request(app.getHttpServer())
      .put('/api/v1/auth/profile')
      .set('Authorization', 'Bearer ' + tokenFor(other))
      .send({ phone: '+84912345678' })
      .expect(409);
    await request(app.getHttpServer())
      .put('/api/v1/users/' + idOf(other))
      .set('Authorization', 'Bearer ' + tokenFor(admin))
      .send({ phone: '0912345678' })
      .expect(409);
    expect(
      (await userModel.collection.findOne({ _id: legacy._id }))?.phone,
    ).toBe('84912345678');
    await request(app.getHttpServer())
      .put('/api/v1/auth/profile')
      .set('Authorization', 'Bearer ' + tokenFor(legacy))
      .send({ phone: '+84912345678' })
      .expect(200);
    expect(
      (await userModel.collection.findOne({ _id: legacy._id }))?.phone,
    ).toBe('+84912345678');
  });
  it('H10 bounds inflated and malformed JSON requests without reporting internal errors', async () => {
    const body = gzipSync(
      Buffer.from(JSON.stringify({ message: 'x'.repeat(2 * 1024 * 1024) })),
    );
    const response = await fetch((await app.getUrl()) + '/api/v1/contacts', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Content-Encoding': 'gzip',
      },
      body: new Uint8Array(body),
    });
    expect(response.status).toBe(413);
    await request(app.getHttpServer())
      .post('/api/v1/contacts')
      .set('Content-Type', 'application/json')
      .send('{invalid')
      .expect(400);
  });
  it('M07 filters doctors by specialty and fee and returns stable pages', async () => {
    const connection = app.get<Connection>(getConnectionToken()),
      specialty = new Types.ObjectId();
    await connection
      .collection('specialists')
      .insertOne({ _id: specialty, name: 'Regression Cardiology' });
    await doctorModel.findByIdAndUpdate(doctorId, {
      specialtyId: specialty,
      consultationFee: 125000,
    });
    await doctorModel.create({
      name: 'Second specialist',
      specialtyId: specialty,
      consultationFee: 650000,
      academicTitle: 'Bác sĩ',
      academicDegree: 'Bác sĩ Y khoa',
      status: DoctorStatus.ACTIVE,
    });
    const list = await request(app.getHttpServer())
      .get(
        '/api/v1/doctors?search=Regression%20Cardiology&maxFee=500000&limit=1&page=1',
      )
      .expect(200);
    expect(responseData(list).pagination).toMatchObject({
      total: 1,
      limit: 1,
      totalPages: 1,
    });
    expect(responseData(list).data).toEqual([
      expect.objectContaining({
        id: doctorId.toString(),
        specialtyName: 'Regression Cardiology',
      }),
    ]);
  });
  it('H05/M07 does not expose other patients through populated plan slots and scopes pagination', async () => {
    const customer = await createUser(UserRole.CUSTOMER),
      other = await createUser(UserRole.CUSTOMER),
      plan = await createPlan();
    await planModel.updateOne(
      { _id: plan._id },
      {
        $set: {
          'timeSlots.1.isBooked': true,
          'timeSlots.1.bookedBy': other._id,
        },
      },
    );
    const result = await request(app.getHttpServer())
      .post('/api/v1/appointments')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .send({
        doctorId: doctorId.toString(),
        planId: idOf(plan),
        date: futureDate,
        timeSlot: '09:00-10:00',
      })
      .expect(201);
    const id = String(responseData(result).id);
    for (const endpoint of [
      '/api/v1/appointments/' + id,
      '/api/v1/appointments/customer/' + idOf(customer) + '?page=1&limit=1',
      '/api/v1/plans/user/' + idOf(customer) + '/bookings?page=1&limit=1',
    ]) {
      const response = await request(app.getHttpServer())
        .get(endpoint)
        .set('Authorization', 'Bearer ' + tokenFor(customer))
        .expect(200);
      expect(JSON.stringify(response.body)).not.toContain('bookedBy');
      expect(JSON.stringify(response.body)).not.toContain(idOf(other));
      if (endpoint.includes('/customer/') || endpoint.includes('/bookings?'))
        expect(responseData(response).pagination).toMatchObject({
          page: 1,
          limit: 1,
          total: 1,
        });
    }
    await request(app.getHttpServer())
      .get(
        '/api/v1/appointments/customer/' +
          idOf(other) +
          '?customerId=' +
          idOf(customer),
      )
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .expect(403);
    await request(app.getHttpServer())
      .get('/api/v1/doctors/' + doctorId.toString() + '/schedule?limit=1001')
      .expect(400);
    await request(app.getHttpServer())
      .get('/api/v1/plans/user/' + idOf(other) + '/bookings')
      .set('Authorization', 'Bearer ' + tokenFor(customer))
      .expect(403);
  });

  it('M07 paginates the specialties alias and validates limits/date-only legacy routes', async () => {
    const collection = app
      .get<Connection>(getConnectionToken())
      .collection('specialists');
    const prefix = new Types.ObjectId().toString();
    await collection.insertMany(
      ['A', 'B'].map((suffix) => ({ name: prefix + suffix })),
    );
    const pages: unknown[] = [];
    for (const page of [1, 2]) {
      const response = await request(app.getHttpServer())
        .get(
          `/api/v1/specialties?search=${prefix}&page=${page}&limit=1&sortBy=name&sortOrder=asc`,
        )
        .expect(200);
      const data = responseData(response);
      expect(data.pagination).toMatchObject({ page, total: 2, limit: 1 });
      pages.push(data.data);
    }
    expect(pages[0]).not.toEqual(pages[1]);
    await request(app.getHttpServer())
      .get('/api/v1/specialties?limit=1001')
      .expect(400);
    for (const route of ['plans', 'available-slots']) {
      await request(app.getHttpServer())
        .get(`/api/v1/doctors/${doctorId.toString()}/${route}?date=2027-02-30`)
        .expect(400);
    }
  });
});
