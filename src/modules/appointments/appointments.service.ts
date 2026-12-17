import { createHash } from 'node:crypto';
import { assertFutureSlot, dateOnly } from '../../common/utils/booking-time';
import { CollectionQueryDto } from '../../common/dto/collection-query.dto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Inject,
  forwardRef,
  Optional,
} from '@nestjs/common';
import { InjectConnection, InjectModel } from '@nestjs/mongoose';
import { Connection, Model, Types } from 'mongoose';
import { Doctor } from '../doctors/schemas/doctor.schema';
import { AppointmentsRepository } from './repositories/appointments.repository';
import {
  CreateAppointmentDto,
  UpdateAppointmentDto,
  ConfirmAppointmentDto,
  AppointmentCreatedResponseDto,
  AppointmentDetailResponseDto,
} from './dto';
import { AppointmentDocument } from './schemas/appointment.schema';
import { AppointmentReadModel } from './interfaces/appointment-read.interface';
import { AppointmentStatus } from '../../enums/appointment-status.enum';
import { PlansService } from '../plans/plans.service';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';
import { UserRole } from '../../enums/user-role.enum';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private readonly appointmentsRepository: AppointmentsRepository,
    @Inject(forwardRef(() => PlansService))
    private readonly plansService: PlansService,
    @InjectConnection() private readonly connection: Connection,
    @Optional()
    @InjectModel(Doctor.name)
    private readonly doctorModel?: Model<Doctor>,
  ) {}

  private getReferenceId(value: unknown): string | undefined {
    if (value instanceof Types.ObjectId) {
      return value.toString();
    }
    if (typeof value === 'string') {
      return value;
    }
    if (typeof value === 'object' && value !== null && '_id' in value) {
      return this.getReferenceId(value._id);
    }
    return undefined;
  }

  private assertCustomerOwnership(
    appointment: { customerId: unknown },
    actor: AuthenticatedUser,
  ): void {
    if (actor.role === UserRole.ADMIN) {
      return;
    }

    if (this.getReferenceId(appointment.customerId) !== actor.id) {
      throw new ForbiddenException(
        'You do not have permission to access this appointment',
      );
    }
  }

  private toDateOnly(value: string | Date): Date {
    return new Date(dateOnly(value));
  }

  private isSlotReserved(status: AppointmentStatus): boolean {
    return (
      status === AppointmentStatus.PENDING ||
      status === AppointmentStatus.CONFIRMED ||
      status === AppointmentStatus.IN_PROGRESS
    );
  }

  private async reserveAppointmentSlot(
    planId: string | undefined,
    doctorId: string,
    date: Date,
    timeSlot: string,
    customerId: string,
    session: import('mongoose').ClientSession,
  ): Promise<void> {
    if (!planId) throw new BadRequestException('A matching plan is required');
    await this.plansService.assertSlotMatchesAppointment(
      planId,
      doctorId,
      date,
      timeSlot,
      session,
    );
    await this.plansService.bookTimeSlot(planId, timeSlot, customerId, session);
  }

  private toCreatedResponseDto(
    appointment: AppointmentDocument,
  ): AppointmentCreatedResponseDto {
    return {
      id: appointment._id.toString(),
      doctorId: appointment.doctorId.toString(),
      customerId: appointment.customerId.toString(),
      planId: appointment.planId?.toString() ?? null,
      timeSlot: appointment.timeSlot,
      date: appointment.date.toISOString().split('T')[0],
      reason: appointment.reason || null,
      status: appointment.status,
      notes: appointment.notes || null,
      createdAt: appointment.createdAt,
      updatedAt: appointment.updatedAt,
    };
  }

  private toDetailResponseDto(
    appointment: AppointmentReadModel,
  ): AppointmentDetailResponseDto {
    return {
      cancelReason: appointment.cancelReason,
      diagnosis: appointment.diagnosis,
      prescription: appointment.prescription,
      fee: appointment.fee,
      _id: appointment._id.toString(),
      doctorId: {
        _id: this.getReferenceId(appointment.doctorId) ?? '',
        name:
          appointment.doctorId !== null &&
          typeof appointment.doctorId === 'object' &&
          'name' in appointment.doctorId
            ? (appointment.doctorId.name ?? '')
            : '',
        academicTitle:
          appointment.doctorId !== null &&
          typeof appointment.doctorId === 'object' &&
          'academicTitle' in appointment.doctorId
            ? (appointment.doctorId.academicTitle ?? null)
            : null,
      },
      customerId: {
        _id: this.getReferenceId(appointment.customerId) ?? '',
        name:
          appointment.customerId !== null &&
          typeof appointment.customerId === 'object' &&
          'name' in appointment.customerId
            ? (appointment.customerId.name ?? '')
            : '',
        email:
          appointment.customerId !== null &&
          typeof appointment.customerId === 'object' &&
          'email' in appointment.customerId
            ? (appointment.customerId.email ?? '')
            : '',
        phone:
          appointment.customerId !== null &&
          typeof appointment.customerId === 'object' &&
          'phone' in appointment.customerId
            ? (appointment.customerId.phone ?? '')
            : '',
      },
      planId: appointment.planId
        ? {
            _id: this.getReferenceId(appointment.planId) ?? '',
            date:
              typeof appointment.planId === 'object' &&
              'date' in appointment.planId
                ? (appointment.planId.date ?? appointment.date)
                : appointment.date,
            timeSlots:
              typeof appointment.planId === 'object' &&
              'timeSlots' in appointment.planId
                ? (appointment.planId.timeSlots ?? []).map((slot) => ({
                    time: slot.time,
                    isBooked: slot.isBooked,
                  }))
                : [],
          }
        : null,
      timeSlot: appointment.timeSlot,
      date: appointment.date,
      reason: appointment.reason || null,
      status: appointment.status,
      notes: appointment.notes || null,
      createdAt: appointment.createdAt,
      updatedAt: appointment.updatedAt,
    };
  }

  async findPage(query: CollectionQueryDto) {
    const page = await this.appointmentsRepository.findPage(query);
    return {
      ...page,
      data: page.data.map((item) =>
        this.toDetailResponseDto(item as unknown as AppointmentReadModel),
      ),
    };
  }

  async create(
    createDto: CreateAppointmentDto,
    actor: AuthenticatedUser,
    idempotencyKey?: string,
  ): Promise<AppointmentCreatedResponseDto> {
    const customerId =
      actor.role === UserRole.ADMIN ? createDto.customerId : actor.id;
    if (!customerId) {
      throw new BadRequestException(
        'Customer ID is required for admin-created appointments',
      );
    }

    let requestKey: string | undefined;
    let requestHash: string | undefined;
    const replay = async () => {
      if (!requestKey) return null;
      const prior =
        await this.appointmentsRepository.findByBookingRequest(requestKey);
      if (!prior) return null;
      if (prior.bookingRequestHash !== requestHash)
        throw new ConflictException('Idempotency key payload mismatch');
      return this.toCreatedResponseDto(prior);
    };
    if (idempotencyKey !== undefined) {
      if (!/^[A-Za-z0-9_-]{16,128}$/.test(idempotencyKey))
        throw new BadRequestException('Invalid Idempotency-Key');
      requestKey = createHash('sha256')
        .update(actor.id + '\0' + idempotencyKey)
        .digest('hex');
      requestHash = createHash('sha256')
        .update(
          JSON.stringify({
            customerId,
            doctorId: createDto.doctorId,
            planId: createDto.planId,
            date: createDto.date,
            timeSlot: createDto.timeSlot,
            reason: createDto.reason ?? null,
          }),
        )
        .digest('hex');
      const receipt = await replay();
      if (receipt) return receipt;
    }
    assertFutureSlot(createDto.date, createDto.timeSlot);
    const appointmentDate = this.toDateOnly(createDto.date);
    const appointmentDto: CreateAppointmentDto = {
      ...createDto,
      customerId,
      date: appointmentDate.toISOString().slice(0, 10),
    };
    this.logger.log('Creating appointment');

    // Fast-path conflict check; the unique index remains the authoritative guard.
    const conflictingAppointments =
      await this.appointmentsRepository.findConflicting(
        appointmentDto.doctorId,
        appointmentDate,
        appointmentDto.timeSlot,
      );

    if (conflictingAppointments.length > 0) {
      const receipt = await replay();
      if (receipt) return receipt;
      throw new ConflictException('Time slot is already booked');
    }

    const session = await this.connection.startSession();
    let appointment: AppointmentDocument | undefined;
    try {
      await session.withTransaction(async () => {
        await this.appointmentsRepository.assertReferences(
          appointmentDto.doctorId,
          customerId,
          session,
        );
        await this.reserveAppointmentSlot(
          appointmentDto.planId,
          appointmentDto.doctorId,
          appointmentDate,
          appointmentDto.timeSlot,
          customerId,
          session,
        );
        appointment = await this.appointmentsRepository.create(
          appointmentDto,
          session,
        );
        if (requestKey) {
          appointment.bookingRequestKey = requestKey;
          appointment.bookingRequestHash = requestHash;
          await appointment.save({ session });
        }
      });
    } catch (error: unknown) {
      // A concurrent request may have committed before this transaction observed a reserved slot.
      const receipt = await replay();
      if (receipt) return receipt;
      if (this.isDuplicateKeyError(error)) {
        throw new ConflictException('Time slot is already booked');
      }
      throw error;
    } finally {
      await session.endSession();
    }

    if (!appointment) {
      throw new ConflictException('Appointment could not be created');
    }
    this.logger.log(`Successfully created appointment: ${appointment.id}`);
    return this.toCreatedResponseDto(appointment);
  }

  private isDuplicateKeyError(error: unknown): boolean {
    return (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === 11000
    );
  }

  async findAll(): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log('Finding all appointments');
    const appointments = await this.appointmentsRepository.findAll();
    this.logger.log(`Found ${appointments.length} appointments`);
    return appointments.map((apt) => this.toDetailResponseDto(apt));
  }

  async findById(id: string): Promise<AppointmentDetailResponseDto> {
    this.logger.log(`Finding appointment by ID: ${id}`);
    const appointment = await this.appointmentsRepository.findById(id);

    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    this.logger.log(`Successfully found appointment: ${id}`);
    return this.toDetailResponseDto(appointment);
  }

  async findByIdForActor(
    id: string,
    actor: AuthenticatedUser,
  ): Promise<AppointmentDetailResponseDto> {
    const appointment = await this.appointmentsRepository.findById(id);
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }
    this.assertCustomerOwnership(appointment, actor);
    return this.toDetailResponseDto(appointment);
  }

  async findByDoctorId(
    doctorId: string,
  ): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Finding appointments for doctor: ${doctorId}`);
    const appointments =
      await this.appointmentsRepository.findByDoctorId(doctorId);
    this.logger.log(
      `Found ${appointments.length} appointments for doctor: ${doctorId}`,
    );
    return appointments.map((apt) => this.toDetailResponseDto(apt));
  }

  async findByCustomerId(
    customerId: string,
  ): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Finding appointments for customer: ${customerId}`);
    const appointments =
      await this.appointmentsRepository.findByCustomerId(customerId);
    this.logger.log(
      `Found ${appointments.length} appointments for customer: ${customerId}`,
    );
    return appointments.map((apt) => this.toDetailResponseDto(apt));
  }

  async findByCustomerIdForActor(
    customerId: string,
    actor: AuthenticatedUser,
    query: CollectionQueryDto,
  ) {
    if (actor.role !== UserRole.ADMIN && actor.id !== customerId) {
      throw new ForbiddenException('You can only view your own appointments');
    }
    query.customerId = customerId;
    return this.findPage(query);
  }

  async findByStatus(
    status: AppointmentStatus,
  ): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Finding appointments with status: ${status}`);
    const appointments = await this.appointmentsRepository.findByStatus(status);
    this.logger.log(
      `Found ${appointments.length} appointments with status: ${status}`,
    );
    return appointments.map((apt) => this.toDetailResponseDto(apt));
  }

  async findByDateRange(
    startDate: string,
    endDate: string,
  ): Promise<AppointmentDetailResponseDto[]> {
    this.logger.log(`Finding appointments between ${startDate} and ${endDate}`);
    const start = new Date(startDate);
    const end = new Date(endDate);
    const appointments = await this.appointmentsRepository.findByDateRange(
      start,
      end,
    );
    this.logger.log(`Found ${appointments.length} appointments in date range`);
    return appointments.map((apt) => this.toDetailResponseDto(apt));
  }

  private assertTransition(
    current: AppointmentStatus,
    next: AppointmentStatus,
  ): void {
    const allowed: Record<AppointmentStatus, AppointmentStatus[]> = {
      pending: [AppointmentStatus.CONFIRMED, AppointmentStatus.CANCELLED],
      confirmed: [
        AppointmentStatus.IN_PROGRESS,
        AppointmentStatus.COMPLETED,
        AppointmentStatus.CANCELLED,
        AppointmentStatus.NO_SHOW,
      ],
      'in-progress': [AppointmentStatus.COMPLETED, AppointmentStatus.CANCELLED],
      completed: [],
      cancelled: [],
      'no-show': [],
    };
    if (current !== next && !allowed[current].includes(next))
      throw new BadRequestException('Invalid appointment status transition');
  }

  async update(
    id: string,
    dto: UpdateAppointmentDto,
    actor?: AuthenticatedUser,
  ): Promise<AppointmentDocument> {
    const session = await this.connection.startSession();
    let result: AppointmentDocument | null = null;
    try {
      await session.withTransaction(async () => {
        const existing = await this.appointmentsRepository.findByIdForMutation(
          id,
          session,
        );
        if (!existing) throw new NotFoundException('Appointment not found');
        if (actor) {
          this.assertCustomerOwnership(existing, actor);
          if (!this.isSlotReserved(existing.status))
            throw new BadRequestException(
              'Only active appointments can be cancelled',
            );
        }
        const doctorId = dto.doctorId ?? this.getReferenceId(existing.doctorId);
        const customerId =
          dto.customerId ?? this.getReferenceId(existing.customerId);
        const planId = dto.planId ?? this.getReferenceId(existing.planId);
        if (!doctorId || !customerId)
          throw new BadRequestException('Appointment has invalid references');
        const date = this.toDateOnly(dto.date ?? existing.date);
        const timeSlot = dto.timeSlot ?? existing.timeSlot;
        const status = dto.status ?? existing.status;
        this.assertTransition(existing.status, status);
        const moved =
          doctorId !== this.getReferenceId(existing.doctorId) ||
          customerId !== this.getReferenceId(existing.customerId) ||
          planId !== this.getReferenceId(existing.planId) ||
          date.getTime() !== this.toDateOnly(existing.date).getTime() ||
          timeSlot !== existing.timeSlot;
        const wasReserved =
          Boolean(existing.planId) && this.isSlotReserved(existing.status);
        const willReserve = this.isSlotReserved(status);
        if (moved && !this.isSlotReserved(existing.status))
          throw new BadRequestException(
            'Historical appointments cannot be rescheduled',
          );
        if (moved && willReserve) assertFutureSlot(date, timeSlot);
        if (willReserve && (moved || !wasReserved))
          await this.appointmentsRepository.assertReferences(
            doctorId,
            customerId,
            session,
          );
        if (wasReserved && (moved || !willReserve))
          await this.plansService.cancelBooking(
            existing.planId!.toString(),
            existing.timeSlot,
            this.getReferenceId(existing.customerId)!,
            session,
          );
        if (willReserve && (moved || !wasReserved))
          await this.reserveAppointmentSlot(
            planId,
            doctorId,
            date,
            timeSlot,
            customerId,
            session,
          );
        result = await this.appointmentsRepository.update(
          id,
          { ...dto, ...(dto.date ? { date: dateOnly(date) } : {}) },
          session,
        );
      });
    } catch (error: unknown) {
      if (this.isDuplicateKeyError(error))
        throw new ConflictException('Time slot is already booked');
      throw error;
    } finally {
      await session.endSession();
    }
    if (!result) throw new NotFoundException('Appointment not found');
    return result;
  }

  async findDoctorIdByEmail(email: string): Promise<string | null> {
    if (!this.doctorModel || !email) return null;
    const doctor = await this.doctorModel
      .findOne({ email: email.trim().toLowerCase() })
      .select('_id')
      .lean()
      .exec();
    return doctor?._id ? doctor._id.toString() : null;
  }

  async findByDoctorEmailForActor(
    actor: AuthenticatedUser,
    query: CollectionQueryDto,
  ) {
    const doctorId = await this.findDoctorIdByEmail(actor.email);
    if (!doctorId) {
      return {
        data: [],
        pagination: {
          page: query.page ?? 1,
          limit: query.limit ?? 10,
          total: 0,
          totalPages: 0,
          hasNext: false,
          hasPrev: false,
        },
      };
    }
    query.doctorId = doctorId;
    return this.findPage(query);
  }

  async confirmAppointment(
    id: string,
    dto: ConfirmAppointmentDto,
    actor?: AuthenticatedUser,
  ): Promise<AppointmentDocument> {
    if (actor && actor.role === UserRole.DOCTOR) {
      const doctorId = await this.findDoctorIdByEmail(actor.email);
      const existing = await this.appointmentsRepository.findById(id);
      if (!existing) throw new NotFoundException('Appointment not found');
      const apptDoctorId =
        existing.doctorId &&
        typeof existing.doctorId === 'object' &&
        '_id' in existing.doctorId
          ? String((existing.doctorId as { _id: unknown })._id)
          : String(existing.doctorId);
      if (!doctorId || apptDoctorId !== doctorId) {
        throw new ForbiddenException(
          'Doctors can only confirm their own appointments',
        );
      }
    }
    return this.update(id, dto);
  }

  cancelAppointment(
    id: string,
    actor: AuthenticatedUser,
    reason?: string,
  ): Promise<AppointmentDocument> {
    return this.update(
      id,
      {
        status: AppointmentStatus.CANCELLED,
        ...(reason ? { cancelReason: reason } : {}),
      },
      actor,
    );
  }

  async delete(id: string): Promise<void> {
    const session = await this.connection.startSession();
    try {
      await session.withTransaction(async () => {
        const existing = await this.appointmentsRepository.findByIdForMutation(
          id,
          session,
        );
        if (!existing) throw new NotFoundException('Appointment not found');
        if (existing.planId && this.isSlotReserved(existing.status))
          await this.plansService.cancelBooking(
            existing.planId.toString(),
            existing.timeSlot,
            existing.customerId.toString(),
            session,
          );
        await this.appointmentsRepository.delete(id, session);
      });
    } finally {
      await session.endSession();
    }
  }

  async count(): Promise<number> {
    return this.appointmentsRepository.count();
  }

  async getStatistics(): Promise<{
    total: number;
    pending: number;
    confirmed: number;
    cancelled: number;
    completed: number;
  }> {
    const [total, pending, confirmed, cancelled, completed] = await Promise.all(
      [
        this.appointmentsRepository.count(),
        this.appointmentsRepository.countByStatus(AppointmentStatus.PENDING),
        this.appointmentsRepository.countByStatus(AppointmentStatus.CONFIRMED),
        this.appointmentsRepository.countByStatus(AppointmentStatus.CANCELLED),
        this.appointmentsRepository.countByStatus(AppointmentStatus.COMPLETED),
      ],
    );

    return { total, pending, confirmed, cancelled, completed };
  }
}
