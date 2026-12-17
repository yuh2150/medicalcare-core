/**
 * Idempotent Graduation Project Demo MVP seed script for MedicalCare Core.
 * Run inside the `api` container or locally against MONGO_URI:
 *   DEMO_SEED_PASSWORD="YourStrongDemoPassword123" node dist/scripts/demo/seed-demo.js
 * or:
 *   MONGO_URI="..." DEMO_SEED_PASSWORD="..." node scripts/demo/seed-demo.cjs
 */
require('reflect-metadata');
const mongoose = require('mongoose');
const path = require('node:path');

(async () => {
  if (
    process.env.NODE_ENV === 'production' &&
    process.env.DEMO_SEED_ALLOW !== 'true'
  ) {
    throw new Error('Refusing demo seed in production without DEMO_SEED_ALLOW=true');
  }
  const mongoUri = process.env.MONGO_URI;
  if (!mongoUri) {
    throw new Error('MONGO_URI is required');
  }
  const demoPassword = process.env.DEMO_SEED_PASSWORD;
  if (!demoPassword || demoPassword.length < 12) {
    throw new Error('DEMO_SEED_PASSWORD must be set and at least 12 characters');
  }

  await mongoose.connect(mongoUri);
  const schema = (file, name) => {
    try {
      return require(path.resolve('/app/dist/modules', file))[name + 'Schema'];
    } catch {
      return require(path.resolve(__dirname, '../../dist/modules', file))[name + 'Schema'];
    }
  };

  const User = mongoose.model('User', schema('users/schemas/user.schema', 'User'));
  const Specialist = mongoose.model(
    'Specialist',
    schema('specialists/schemas/specialist.schema', 'Specialist'),
  );
  const Doctor = mongoose.model('Doctor', schema('doctors/schemas/doctor.schema', 'Doctor'));
  const Plan = mongoose.model('Plan', schema('plans/schemas/plan.schema', 'Plan'));
  const Appointment = mongoose.model(
    'Appointment',
    schema('appointments/schemas/appointment.schema', 'Appointment'),
  );

  const upsertUser = async ({ name, email, phone, role }) => {
    let user = await User.findOne({ email });
    if (!user) {
      user = await User.create({
        name,
        email,
        phone,
        password: demoPassword,
        role,
        status: 'active',
      });
    }
    return user;
  };

  const patient = await upsertUser({
    name: 'Nguyễn Minh An (Bệnh nhân Demo)',
    email: 'patient@demo.medicalcare.local',
    phone: '+84901234561',
    role: 'customer',
  });
  const doctorUser = await upsertUser({
    name: 'BS. Trần Hoàng Minh',
    email: 'doctor@demo.medicalcare.local',
    phone: '+84901234562',
    role: 'doctor',
  });
  await upsertUser({
    name: 'Quản trị viên MedicalCare',
    email: 'admin@demo.medicalcare.local',
    phone: '+84901234563',
    role: 'admin',
  });

  const ensureSpecialty = async (name, description) => {
    let spec = await Specialist.findOne({ name });
    if (!spec) {
      spec = await Specialist.create({ name, description, status: 'active' });
    }
    return spec;
  };

  const dermSpec = await ensureSpecialty(
    'Da liễu',
    'Khám, tư vấn các bệnh lý da liễu và hỗ trợ phân tích hình ảnh tổn thương da.',
  );
  const generalSpec = await ensureSpecialty(
    'Nội tổng quát',
    'Khám sức khỏe tổng quát, tư vấn triệu chứng ban đầu và theo dõi định kỳ.',
  );
  const cardioSpec = await ensureSpecialty(
    'Tim mạch',
    'Tư vấn huyết áp, tim mạch và quản lý yếu tố nguy cơ.',
  );

  const ensureDoctor = async ({ name, email, phone, specialtyId, degree }) => {
    let doc = await Doctor.findOne({ email });
    if (!doc) {
      doc = await Doctor.create({
        name,
        email,
        phone,
        specialtyId,
        academicTitle: 'Bác sĩ',
        academicDegree: degree,
        status: 'active',
      });
    }
    return doc;
  };

  const primaryDoctor = await ensureDoctor({
    name: 'BS. Trần Hoàng Minh',
    email: 'doctor@demo.medicalcare.local',
    phone: '+84901234562',
    specialtyId: dermSpec._id,
    degree: 'Bác sĩ Chuyên khoa II Da liễu',
  });
  await ensureDoctor({
    name: 'BS. Lê Thu Hà',
    email: 'lethuha@demo.medicalcare.local',
    phone: '+84901234564',
    specialtyId: generalSpec._id,
    degree: 'Thạc sĩ Y khoa Nội tổng quát',
  });
  await ensureDoctor({
    name: 'PGS.TS. Phạm Quốc Bảo',
    email: 'phamquocbao@demo.medicalcare.local',
    phone: '+84901234565',
    specialtyId: cardioSpec._id,
    degree: 'Phó Giáo sư Tim mạch',
  });

  // Seed 5 upcoming days of plans for primary demo doctor
  let firstPlan = null;
  for (let offset = 1; offset <= 5; offset++) {
    const d = new Date(Date.now() + offset * 86400000);
    const isoDate = d.toISOString().slice(0, 10);
    const dateVal = new Date(`${isoDate}T00:00:00.000Z`);
    let plan = await Plan.findOne({ doctorId: primaryDoctor._id, date: dateVal });
    if (!plan) {
      plan = await Plan.create({
        doctorId: primaryDoctor._id,
        date: dateVal,
        timeSlots: [
          { time: '08:00-09:00', isBooked: false },
          { time: '09:00-10:00', isBooked: false },
          { time: '10:00-11:00', isBooked: false },
          { time: '14:00-15:00', isBooked: false },
        ],
      });
    }
    if (!firstPlan) firstPlan = { plan, dateVal };
  }

  // Seed 1 pending demo appointment for Doctor Portal demonstration if none exists
  if (firstPlan) {
    const existingAppt = await Appointment.findOne({
      doctorId: primaryDoctor._id,
      customerId: patient._id,
      date: firstPlan.dateVal,
    });
    if (!existingAppt) {
      await Appointment.create({
        customerId: patient._id,
        customerName: patient.name,
        doctorId: primaryDoctor._id,
        planId: firstPlan.plan._id,
        date: firstPlan.dateVal,
        timeSlot: '08:00-09:00',
        status: 'pending',
        reason: 'Kiểm tra nốt sắc tố da vùng cánh tay',
      });
      await Plan.updateOne(
        { _id: firstPlan.plan._id, 'timeSlots.time': '08:00-09:00' },
        { $set: { 'timeSlots.$.isBooked': true } },
      );
    }
  }

  console.log(
    JSON.stringify({
      status: 'seeded',
      users: {
        patient: 'patient@demo.medicalcare.local',
        doctor: 'doctor@demo.medicalcare.local',
        admin: 'admin@demo.medicalcare.local',
      },
      doctorUserId: String(doctorUser._id),
      primaryDoctorId: String(primaryDoctor._id),
    }),
  );
  await mongoose.disconnect();
})().catch((err) => {
  console.error('Demo seed failed:', err.message || err);
  process.exitCode = 1;
});
