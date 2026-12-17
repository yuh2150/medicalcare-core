import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AssistantRepository } from './assistant.repository';
import { AssistantEvidenceService } from './assistant-evidence.service';
import {
  ALL_TOOLS,
  AssistantRunDto,
  CLINICAL_TOOLS,
  FacilityDto,
  HealthRecordDto,
  ReviewDecisionDto,
  SpecialtyRoutingDto,
} from './assistant.dto';
import { assessSymptoms, adultBmi } from './health-assessment';
import { AppointmentsService } from '../appointments/appointments.service';
import { DoctorsService } from '../doctors/doctors.service';
import { SpecialistsService } from '../specialists/specialists.service';
import { PlansService } from '../plans/plans.service';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { UserRole } from '../../enums/user-role.enum';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import { futureSlots } from '../../common/utils/public-availability';
import { DoctorStatus } from '../../enums/doctor-status.enum';
import { appointmentInstant } from './appointment-time';

@Injectable()
export class AssistantService {
  constructor(
    private readonly repo: AssistantRepository,
    private readonly evidence: AssistantEvidenceService,
    private readonly appointments: AppointmentsService,
    private readonly doctors: DoctorsService,
    private readonly specialties: SpecialistsService,
    private readonly plans: PlansService,
    private readonly config: ConfigService = new ConfigService(),
  ) {}

  catalog(actor: AuthenticatedUser) {
    return ALL_TOOLS.filter(
      (tool) => tool !== 'recommend_health_screening' || this.clinicalEnabled(),
    )
      .filter(
        (tool) =>
          !CLINICAL_TOOLS.includes(tool as (typeof CLINICAL_TOOLS)[number]) ||
          (this.clinicalEnabled() &&
            (actor.role === UserRole.DOCTOR || actor.role === UserRole.ADMIN)),
      )
      .map((name) => ({
        name,
        group: CLINICAL_TOOLS.includes(name as (typeof CLINICAL_TOOLS)[number])
          ? 'clinical'
          : [
                'collect_symptoms',
                'check_red_flags',
                'triage_patient',
                'calculate_bmi',
                'get_vital_signs',
                'get_medical_history',
                'check_allergies',
                'recommend_health_screening',
              ].includes(name)
            ? 'health'
            : 'booking',
      }));
  }
  private clinicalEnabled() {
    return this.config.get<string>('ASSISTANT_CLINICAL_ENABLED') === 'true';
  }
  private clinician(actor: AuthenticatedUser) {
    if (![UserRole.DOCTOR, UserRole.ADMIN].includes(actor.role))
      throw new ForbiddenException('Clinical tools require a doctor');
  }
  private async patient(dto: AssistantRunDto, actor: AuthenticatedUser) {
    const id = dto.patientId || actor.id;
    if (id !== actor.id && actor.role !== UserRole.ADMIN) {
      const record = await this.repo.record(id);
      if (
        actor.role !== UserRole.DOCTOR ||
        !record?.careTeamIds?.includes(actor.id)
      )
        throw new ForbiddenException('Patient relationship is not authorized');
    }
    return id;
  }
  private required<T>(value: T | undefined, name: string): T {
    if (value === undefined || value === null || value === '')
      throw new BadRequestException(`${name} is required`);
    return value;
  }
  health(actor: AuthenticatedUser) {
    return this.repo.record(actor.id);
  }
  async options(actor: AuthenticatedUser) {
    const query = Object.assign(new CollectionQueryDto(), {
      limit: 100,
      status: 'active',
    });
    const [doctors, specialties, reviewers, drafts, orders, patients] =
      await Promise.all([
        this.doctors.findPage(query),
        this.specialties.findPage(query),
        this.repo.doctors(),
        this.repo.ownDrafts(actor.id),
        this.repo.ownOrders(actor.id),
        [UserRole.ADMIN, UserRole.DOCTOR].includes(actor.role)
          ? this.repo.patients(actor.id, actor.role === UserRole.ADMIN)
          : Promise.resolve([]),
      ]);
    const appointments = [UserRole.CUSTOMER, UserRole.ADMIN].includes(
      actor.role,
    )
      ? await this.appointments.findByCustomerIdForActor(
          actor.id,
          actor,
          Object.assign(new CollectionQueryDto(), { limit: 100 }),
        )
      : actor.role === UserRole.DOCTOR
        ? await this.appointments.findByDoctorEmailForActor(
            actor,
            Object.assign(new CollectionQueryDto(), { limit: 100 }),
          )
        : { data: [] };
    return {
      doctors: doctors.data,
      specialties: specialties.data,
      reviewers,
      drafts,
      orders,
      patients,
      appointments: appointments.data,
    };
  }
  async facility(dto: FacilityDto, actor: AuthenticatedUser, id?: string) {
    if (actor.role !== UserRole.ADMIN)
      throw new ForbiddenException('Admin required');
    const item = id
      ? await this.repo.updateFacility(id, dto)
      : await this.repo.createFacility(dto);
    if (!item) throw new NotFoundException('Facility not found');
    return item;
  }
  async specialtyRoute(dto: SpecialtyRoutingDto, actor: AuthenticatedUser) {
    if (actor.role !== UserRole.ADMIN)
      throw new ForbiddenException('Admin required');
    if (!dto.phrase.trim()) throw new BadRequestException('Phrase is required');
    if (!(await this.specialties.findById(dto.specialtyId)))
      throw new NotFoundException('Specialty not found');
    return this.repo.saveSpecialtyRoute(dto, actor.id);
  }
  async saveHealth(dto: HealthRecordDto, actor: AuthenticatedUser) {
    if (
      dto.vitals &&
      Object.keys(dto.vitals).filter((key) => key !== 'measuredAt').length === 0
    )
      throw new BadRequestException(
        'At least one vital measurement is required',
      );
    if (dto.vitals && new Date(dto.vitals.measuredAt) > new Date())
      throw new BadRequestException('Measurement cannot be in the future');
    if (dto.careTeamIds && !(await this.repo.validDoctors(dto.careTeamIds)))
      throw new BadRequestException('Care team must contain active doctors');
    return this.repo.saveRecord(actor.id, dto);
  }
  async dueReminders(actor: AuthenticatedUser) {
    const items = await this.repo.dueReminders(actor.id);
    const active = await Promise.all(
      items.map(async (item) => {
        try {
          const appointment = await this.appointments.findByIdForActor(
            item.appointmentId,
            actor,
          );
          const day = new Date(appointment.date).toISOString().slice(0, 10);
          const start = appointmentInstant(day, appointment.timeSlot);
          const unchanged =
            item.appointmentStart &&
            new Date(item.appointmentStart).getTime() === start.getTime();
          return unchanged &&
            start > new Date() &&
            ['pending', 'confirmed'].includes(appointment.status)
            ? { ...item, appointment }
            : null;
        } catch (error) {
          if (
            error instanceof NotFoundException ||
            error instanceof ForbiddenException
          )
            return null;
          throw error;
        }
      }),
    );
    return active.filter(Boolean);
  }
  async reviews(actor: AuthenticatedUser) {
    this.clinician(actor);
    const queue = await this.repo.reviewQueue(actor.id);
    const allowed = await Promise.all(
      queue.map(async (draft) => {
        const patient = await this.repo.record(draft.patientId);
        return patient?.careTeamIds?.includes(actor.id) ||
          actor.role === UserRole.ADMIN
          ? draft
          : null;
      }),
    );
    return allowed.filter(Boolean);
  }
  async review(id: string, dto: ReviewDecisionDto, actor: AuthenticatedUser) {
    this.clinician(actor);
    const draft = await this.repo.draft(id);
    if (!draft) throw new NotFoundException('Draft not found');
    await this.patient(
      { tool: 'request_human_review', patientId: draft.patientId },
      actor,
    );
    const record = await this.repo.decideReview(id, actor.id, dto);
    if (!record)
      throw new ConflictException(
        'Review already decided, unavailable, or self-review denied',
      );
    return record;
  }

  async run(
    dto: AssistantRunDto,
    actor: AuthenticatedUser,
    idempotencyKey?: string,
  ): Promise<unknown> {
    const tool = dto.tool;
    if (
      (CLINICAL_TOOLS.includes(tool as (typeof CLINICAL_TOOLS)[number]) ||
        tool === 'recommend_health_screening') &&
      !this.clinicalEnabled()
    )
      throw new ServiceUnavailableException(
        'Clinical features are disabled pending independent review',
      );
    if (!this.catalog(actor).some((item) => item.name === tool))
      throw new ForbiddenException('Tool is not allowed');
    if (tool === 'search_doctors') {
      const query = Object.assign(new CollectionQueryDto(), {
        specialtyId: dto.specialtyId,
        search: dto.query,
        status: 'active',
        limit: 30,
      });
      return this.doctors.findPage(query);
    }
    if (tool === 'search_facilities')
      return this.repo.searchFacilities(dto.query, dto.specialtyId);
    if (tool === 'check_availability') {
      const doctorId = this.required(dto.doctorId, 'doctorId');
      const doctor = await this.doctors.findById(doctorId);
      if (doctor.deletedAt || doctor.status !== DoctorStatus.ACTIVE)
        throw new NotFoundException('Doctor unavailable');
      const plan = await this.plans.findByDateAndDoctor(
        this.required(dto.date, 'date'),
        doctorId,
      );
      if (!plan) return { availableSlots: [] };
      return {
        doctorId,
        planId: String(plan._id),
        date: dto.date,
        availableSlots: futureSlots(plan.date, plan.timeSlots)
          .filter((slot) => !slot.isBooked)
          .map((slot) => slot.time),
      };
    }
    if (tool === 'recommend_specialty') {
      const assessment = assessSymptoms(dto.symptoms);
      if (assessment.urgency === 'emergency') return assessment;
      const text = this.required(dto.query, 'query')
        .normalize('NFC')
        .toLowerCase();
      if (assessSymptoms({ description: text }).urgency === 'emergency')
        return assessSymptoms({ description: text });
      const routes = this.clinicalEnabled()
        ? await this.repo.specialtyRoutes()
        : [];
      const matching = routes.filter((route) =>
        text.includes(route.phrase.normalize('NFC').toLowerCase()),
      );
      const recommended = await Promise.all(
        matching.map(async (route) => ({
          specialty: await this.specialties.findById(route.specialtyId),
          matchedPhrase: route.phrase,
          source: route.sourceUrl,
        })),
      );
      const query = Object.assign(new CollectionQueryDto(), {
        search: dto.query,
        limit: 20,
      });
      return {
        assessment,
        recommendations: recommended.filter((item) => item.specialty),
        specialties: await this.specialties.findPage(query),
        requiresClinicianReview: true,
        message: matching.length
          ? 'Gợi ý dựa trên quy tắc đã được quản trị duyệt. Nhân viên y tế cần xác nhận chuyên khoa phù hợp.'
          : 'Chưa có quy tắc chuyên khoa được duyệt cho triệu chứng này. Hãy trao đổi với nhân viên y tế; kết quả dưới đây chỉ khớp từ khóa.',
      };
    }
    if (tool === 'get_appointment')
      return this.appointments.findByIdForActor(
        this.required(dto.appointmentId, 'appointmentId'),
        actor,
      );
    if (
      [
        'book_appointment',
        'reschedule_appointment',
        'cancel_appointment',
      ].includes(tool)
    ) {
      if (![UserRole.ADMIN, UserRole.CUSTOMER].includes(actor.role))
        throw new ForbiddenException('Customer or admin required');
      if (dto.confirmed !== true)
        throw new BadRequestException('Explicit confirmation is required');
      if (tool === 'cancel_appointment')
        return this.appointments.cancelAppointment(
          this.required(dto.appointmentId, 'appointmentId'),
          actor,
          dto.reason,
        );
      const selection = {
        doctorId: this.required(dto.doctorId, 'doctorId'),
        planId: this.required(dto.planId, 'planId'),
        date: this.required(dto.date, 'date'),
        timeSlot: this.required(dto.timeSlot, 'timeSlot'),
      };
      if (tool === 'reschedule_appointment') {
        const id = this.required(dto.appointmentId, 'appointmentId');
        const current = await this.appointments.findByIdForActor(id, actor);
        if (!['pending', 'confirmed'].includes(current.status))
          throw new BadRequestException(
            'Only upcoming appointments can be rescheduled',
          );
        return this.appointments.update(id, selection, actor);
      }
      return this.appointments.create(
        {
          ...selection,
          customerId: await this.patient(dto, actor),
          reason: dto.reason,
        },
        actor,
        idempotencyKey,
      );
    }
    if (tool === 'appointment_reminder') {
      const id = this.required(dto.appointmentId, 'appointmentId');
      const appointment = await this.appointments.findByIdForActor(id, actor);
      if (!['pending', 'confirmed'].includes(appointment.status))
        throw new BadRequestException('Appointment is not upcoming');
      const remindAt = new Date(this.required(dto.remindAt, 'remindAt'));
      const day = new Date(appointment.date).toISOString().slice(0, 10);
      const start = appointmentInstant(day, appointment.timeSlot);
      if (remindAt <= new Date() || remindAt >= start)
        throw new BadRequestException(
          'Reminder must be in the future and before the appointment',
        );
      return {
        reminder: await this.repo.saveReminder(actor.id, id, remindAt, start),
        channel: 'in_app',
        message:
          'Nhắc lịch hiển thị trong ứng dụng khi bạn mở trang trợ lý; hãy tạo lại nhắc lịch sau khi đổi lịch khám.',
      };
    }
    if (tool === 'check_payment_status') {
      const order = await this.repo.payment(
        this.required(dto.orderId, 'orderId'),
        await this.patient(dto, actor),
      );
      if (!order) throw new NotFoundException('Payment record not found');
      return order;
    }
    if (tool === 'calculate_bmi')
      return adultBmi(
        this.required(dto.weightKg, 'weightKg'),
        this.required(dto.heightCm, 'heightCm'),
        this.required(dto.age, 'age'),
      );
    if (
      ['collect_symptoms', 'check_red_flags', 'triage_patient'].includes(tool)
    ) {
      const symptoms = this.required(dto.symptoms, 'symptoms');
      const assessment = assessSymptoms(symptoms);
      if (tool === 'collect_symptoms')
        await this.repo.saveRecord(await this.patient(dto, actor), {
          symptoms,
        });
      return { symptoms, ...assessment, recorded: tool === 'collect_symptoms' };
    }
    if (
      ['get_vital_signs', 'get_medical_history', 'check_allergies'].includes(
        tool,
      )
    ) {
      const record = await this.repo.record(await this.patient(dto, actor));
      const key =
        tool === 'get_vital_signs'
          ? 'vitals'
          : tool === 'check_allergies'
            ? 'allergies'
            : 'medicalHistory';
      const value = record?.[key];
      const recorded =
        value != null && (!Array.isArray(value) || value.length > 0);
      return {
        [key]: recorded ? value : null,
        status: recorded ? 'recorded' : 'not_recorded',
        source: 'patient_reported_unverified',
      };
    }
    if (tool === 'recommend_health_screening') {
      return this.evidence.search(
        'search_clinical_guidelines',
        `General preventive health screening guidelines: ${this.required(dto.query, 'query')}`,
        actor,
      );
    }
    this.clinician(actor);
    if (tool === 'request_human_review') {
      const reviewerId = this.required(dto.reviewerId, 'reviewerId');
      if (
        reviewerId === actor.id ||
        !(await this.repo.validDoctors([reviewerId]))
      )
        throw new BadRequestException(
          'Select another active doctor for review',
        );
      const current = await this.repo.draft(
        this.required(dto.draftId, 'draftId'),
      );
      if (!current || current.authorId !== actor.id)
        throw new NotFoundException('Draft not found');
      await this.patient(
        { tool: 'request_human_review', patientId: current.patientId },
        actor,
      );
      const patient = await this.repo.record(current.patientId);
      if (!patient?.careTeamIds?.includes(reviewerId))
        throw new ForbiddenException('Reviewer does not have patient consent');
      const draft = await this.repo.requestReview(
        this.required(dto.draftId, 'draftId'),
        actor.id,
        reviewerId,
      );
      if (!draft)
        throw new ConflictException('Draft unavailable or already submitted');
      return draft;
    }
    if (tool === 'summarize_clinical_case' || tool === 'draft_clinical_note') {
      const patientId = await this.patient(dto, actor);
      const record = await this.repo.record(patientId);
      if (!record) throw new NotFoundException('No recorded clinical facts');
      const content = [
        'BẢN NHÁP — cần bác sĩ kiểm duyệt',
        `Nguồn: ${record.source}`,
        `Triệu chứng: ${JSON.stringify(record.symptoms ?? null)}`,
        `Tiền sử: ${JSON.stringify(record.medicalHistory ?? null)}`,
        `Dị ứng: ${JSON.stringify(record.allergies ?? null)}`,
        `Thuốc tự khai: ${JSON.stringify(record.medications ?? null)}`,
        `Chỉ số: ${JSON.stringify(record.vitals ?? null)}`,
        'Đánh giá/chẩn đoán/kế hoạch: chờ bác sĩ bổ sung.',
      ].join('\n');
      return this.repo.createDraft(patientId, actor.id, tool, content);
    }
    const result = await this.evidence.search(
      tool,
      this.required(dto.query, 'query'),
      actor,
    );
    if (tool === 'suggest_differential_diagnosis') {
      // Only literature evidence is returned. No unsupported patient diagnosis is invented.
      return {
        ...result,
        requiresClinicianReview: true,
        interpretation:
          'Tài liệu để bác sĩ xây dựng chẩn đoán phân biệt; chưa có chẩn đoán cho bệnh nhân.',
      };
    }
    return result;
  }
}
