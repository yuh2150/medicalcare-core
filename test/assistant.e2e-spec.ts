import { Test } from '@nestjs/testing';
import { getModelToken } from '@nestjs/mongoose';
import { NestExpressApplication } from '@nestjs/platform-express';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Model, Types } from 'mongoose';
import { join } from 'path';
import request from 'supertest';
import { configureApp } from '../src/app.setup';
import { User, UserDocument } from '../src/modules/users/schemas/user.schema';
import { JwtUtilService } from '../src/utils/jwt.service';
import { AiRateLimitGuard } from '../src/modules/auth/guards/ai-rate-limit.guard';
import { UserRole } from '../src/enums/user-role.enum';
import { UserStatus } from '../src/enums/user-status.enum';
import { DoctorStatus } from '../src/enums/doctor-status.enum';
import { ALL_TOOLS } from '../src/modules/assistant/assistant.dto';
import { Doctor } from '../src/modules/doctors/schemas/doctor.schema';
import { Specialist } from '../src/modules/specialists/schemas/specialist.schema';
import { Plan } from '../src/modules/plans/schemas/plan.schema';
import { Order } from '../src/modules/content/content.schemas';

function data<T>(response: { body: unknown }): T {
  return (response.body as { data: T }).data;
}

describe('Assistant persisted workflows', () => {
  let app: NestExpressApplication;
  let database: MongoMemoryReplSet;
  let patient: UserDocument,
    other: UserDocument,
    author: UserDocument,
    reviewer: UserDocument,
    admin: UserDocument;
  let userModel: Model<User>;
  const token = (user: UserDocument) =>
    app.get(JwtUtilService).signAccessToken({
      sub: String(user._id),
      email: user.email,
      name: user.name,
      role: user.role,
    });
  const post = (user: UserDocument, path: string, body: object) =>
    request(app.getHttpServer())
      .post('/api/v1/assistant/' + path)
      .auth(token(user), { type: 'bearer' })
      .send(body);
  const put = (user: UserDocument, path: string, body: object) =>
    request(app.getHttpServer())
      .put('/api/v1/assistant/' + path)
      .auth(token(user), { type: 'bearer' })
      .send(body);
  const get = (user: UserDocument, path: string) =>
    request(app.getHttpServer())
      .get('/api/v1/assistant/' + path)
      .auth(token(user), { type: 'bearer' });
  beforeAll(async () => {
    process.env.NODE_ENV = 'test';
    process.env.ASSISTANT_CLINICAL_ENABLED = 'true'; // isolated consent/review fixtures only
    process.env.JWT_ACCESS_SECRET =
      'assistant-test-access-secret-at-least-32-characters';
    process.env.JWT_REFRESH_SECRET =
      'assistant-test-refresh-secret-at-least-32-characters';
    process.env.REDIS_URL = 'redis://127.0.0.1:6379';
    database = await MongoMemoryReplSet.create({
      binary: {
        version: '7.0.14',
        downloadDir: join(process.cwd(), '.cache', 'mongodb-binaries'),
      },
      replSet: { count: 1 },
    });
    process.env.MONGO_URI = database.getUri('assistant-e2e');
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
    userModel = app.get(getModelToken(User.name));
    async function user(role: UserRole) {
      const id = new Types.ObjectId().toString();
      return userModel.create({
        name: role + id,
        email: id + '@example.com',
        phone: '+849' + Math.floor(Math.random() * 900000000 + 100000000),
        password: 'test-password-for-assistant',
        role,
        status: UserStatus.ACTIVE,
      });
    }
    [patient, other, author, reviewer, admin] = await Promise.all([
      user(UserRole.CUSTOMER),
      user(UserRole.CUSTOMER),
      user(UserRole.DOCTOR),
      user(UserRole.DOCTOR),
      user(UserRole.ADMIN),
    ]);
  }, 60000);
  afterAll(async () => {
    await app?.close();
    await database?.stop();
  });

  it('requires authentication and returns all 26 tools only to authorized roles', async () => {
    await request(app.getHttpServer())
      .get('/api/v1/assistant/tools')
      .expect(401);
    const full = await get(admin, 'tools').expect(200);
    expect(
      data<{ name: string }[]>(full)
        .map((item) => item.name)
        .sort(),
    ).toEqual([...ALL_TOOLS].sort());
    const publicTools = await get(patient, 'tools').expect(200);
    expect(
      data<{ group: string }[]>(publicTools).some(
        (item) => item.group === 'clinical',
      ),
    ).toBe(false);
  });
  it('rejects forged authority and malformed nested measurements', async () => {
    await post(patient, 'run', {
      tool: 'calculate_bmi',
      roles: ['admin'],
      weightKg: 70,
      heightCm: 170,
      age: 30,
    }).expect(400);
    await put(patient, 'health-record', {
      vitals: { measuredAt: new Date().toISOString(), oxygenSaturation: 500 },
    }).expect(400);
  });
  it('stores symptoms and escalates positives without inventing normal findings', async () => {
    const response = await post(patient, 'run', {
      tool: 'collect_symptoms',
      symptoms: { description: 'Đau ngực', chestPain: true },
    }).expect(201);
    expect(data<{ urgency: string }>(response).urgency).toBe('emergency');
    const record = await get(patient, 'health-record').expect(200);
    expect(
      data<{ symptoms: { chestPain: boolean } }>(record).symptoms.chestPain,
    ).toBe(true);
    const allergies = await post(patient, 'run', {
      tool: 'check_allergies',
    }).expect(201);
    expect(data<{ status: string }>(allergies).status).toBe('not_recorded');
  });
  it('enforces consent for patient records and for review assignment; review is durable and single-use', async () => {
    await put(patient, 'health-record', {
      medicalHistory: ['Recorded condition'],
      allergies: ['Recorded allergy'],
      careTeamIds: [String(author._id), String(reviewer._id)],
    }).expect(200);
    await post(other, 'run', {
      tool: 'get_medical_history',
      patientId: String(patient._id),
    }).expect(403);
    const read = await post(author, 'run', {
      tool: 'get_medical_history',
      patientId: String(patient._id),
    }).expect(201);
    expect(data<{ medicalHistory: string[] }>(read).medicalHistory).toEqual([
      'Recorded condition',
    ]);
    const draft = await post(author, 'run', {
      tool: 'draft_clinical_note',
      patientId: String(patient._id),
    }).expect(201);
    const draftId = data<{ _id: string }>(draft)._id;
    await post(author, 'run', {
      tool: 'request_human_review',
      draftId,
      reviewerId: String(author._id),
    }).expect(400);
    await post(author, 'run', {
      tool: 'request_human_review',
      draftId,
      reviewerId: String(reviewer._id),
    }).expect(201);
    const queue = await get(reviewer, 'reviews').expect(200);
    expect(
      data<{ _id: string }[]>(queue).some((item) => item._id === draftId),
    ).toBe(true);
    await post(author, `reviews/${draftId}/decision`, {
      decision: 'approved',
      note: '',
    }).expect(409);
    await post(reviewer, `reviews/${draftId}/decision`, {
      decision: 'approved',
      note: 'Checked recorded facts',
    }).expect(201);
    await post(reviewer, `reviews/${draftId}/decision`, {
      decision: 'rejected',
      note: '',
    }).expect(409);
    await put(patient, 'health-record', { careTeamIds: [] }).expect(200);
    await post(author, 'run', {
      tool: 'get_medical_history',
      patientId: String(patient._id),
    }).expect(403);
  });
  it('keeps facilities persisted and protected against regex input', async () => {
    await post(patient, 'facilities', {
      name: 'Clinic',
      address: 'Address',
      specialtyIds: [],
      active: true,
    }).expect(403);
    await post(admin, 'facilities', {
      name: 'Clinic [A]',
      address: 'Address',
      specialtyIds: [],
      active: true,
    }).expect(201);
    const response = await post(patient, 'run', {
      tool: 'search_facilities',
      query: '[A]',
    }).expect(201);
    expect(data<unknown[]>(response)).toHaveLength(1);
  });
  it('uses reviewed specialty routes and protects payment records with BSON references', async () => {
    const specialty = await app
      .get<Model<Specialist>>(getModelToken(Specialist.name))
      .create({ name: 'Reviewed specialty' });
    await put(admin, 'specialty-routes', {
      phrase: 'reviewed symptom',
      specialtyId: String(specialty._id),
      sourceUrl: 'https://example.org/reviewed-guideline',
      active: true,
    }).expect(200);
    const recommendation = await post(patient, 'run', {
      tool: 'recommend_specialty',
      query: 'reviewed symptom',
    }).expect(201);
    expect(
      data<{ recommendations: unknown[] }>(recommendation).recommendations,
    ).toHaveLength(1);
    const order = await app
      .get<Model<Order>>(getModelToken(Order.name))
      .create({
        patientId: patient._id,
        type: 'consultation',
        items: [],
        totalAmount: 100,
        paymentStatus: 'paid',
      });
    const payment = await post(patient, 'run', {
      tool: 'check_payment_status',
      orderId: String(order._id),
    }).expect(201);
    expect(data<{ paymentStatus: string }>(payment).paymentStatus).toBe('paid');
    await post(other, 'run', {
      tool: 'check_payment_status',
      orderId: String(order._id),
    }).expect(404);
  });
  it('books, protects ownership, reschedules and cancels actual reservations', async () => {
    const specialty = await app
      .get<Model<Specialist>>(getModelToken(Specialist.name))
      .create({ name: 'General test specialty' });
    const doctor = await app
      .get<Model<Doctor>>(getModelToken(Doctor.name))
      .create({
        name: 'Test doctor',
        specialtyId: specialty._id,
        academicTitle: 'Bác sĩ',
        academicDegree: 'Bác sĩ Y khoa',
        status: DoctorStatus.ACTIVE,
      });
    const date = new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10);
    const plans = app.get<Model<Plan>>(getModelToken(Plan.name));
    const plan = await plans.create({
      doctorId: doctor._id,
      date: new Date(date),
      timeSlots: [
        { time: '09:00-10:00', isBooked: false },
        { time: '10:00-11:00', isBooked: false },
      ],
    });
    const selection = {
      doctorId: String(doctor._id),
      planId: String(plan._id),
      date,
      timeSlot: '09:00-10:00',
    };
    const discovered = await post(patient, 'run', {
      tool: 'search_doctors',
      specialtyId: String(specialty._id),
    }).expect(201);
    expect(data<{ data: unknown[] }>(discovered).data).toHaveLength(1);
    await post(patient, 'run', {
      tool: 'book_appointment',
      ...selection,
    }).expect(400);
    const booked = await post(patient, 'run', {
      tool: 'book_appointment',
      ...selection,
      confirmed: true,
    }).expect(201);
    const appointmentId = data<{ id: string }>(booked).id;
    await post(other, 'run', { tool: 'get_appointment', appointmentId }).expect(
      403,
    );
    const available = await post(patient, 'run', {
      tool: 'check_availability',
      doctorId: String(doctor._id),
      date,
    }).expect(201);
    expect(
      data<{ availableSlots: string[] }>(available).availableSlots,
    ).toEqual(['10:00-11:00']);
    await post(patient, 'run', {
      tool: 'appointment_reminder',
      appointmentId,
      remindAt: new Date(Date.now() + 86400000).toISOString(),
    }).expect(201);
    await post(patient, 'run', {
      tool: 'reschedule_appointment',
      ...selection,
      timeSlot: '10:00-11:00',
      appointmentId,
      confirmed: true,
    }).expect(201);
    const changedPlan = await plans.findById(plan._id).lean();
    expect(
      changedPlan?.timeSlots.find((slot) => slot.time === '09:00-10:00')
        ?.isBooked,
    ).toBe(false);
    expect(
      changedPlan?.timeSlots.find((slot) => slot.time === '10:00-11:00')
        ?.isBooked,
    ).toBe(true);
    await post(patient, 'run', {
      tool: 'cancel_appointment',
      appointmentId,
      confirmed: true,
    }).expect(201);
    expect(
      (await plans.findById(plan._id).lean())?.timeSlots.every(
        (slot) => !slot.isBooked,
      ),
    ).toBe(true);
  });
});
