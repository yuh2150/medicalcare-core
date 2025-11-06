import { Injectable, NotFoundException, ConflictException, BadRequestException, Logger, Inject, forwardRef } from '@nestjs/common';
import { AppointmentsRepository } from './repositories/appointments.repository';
import { CreateAppointmentDto, UpdateAppointmentDto, ConfirmAppointmentDto } from './dto';
import { AppointmentDocument } from './schemas/appointment.schema';
import { AppointmentStatus } from '../../enums/appointment-status.enum';
import { PlansService } from '../plans/plans.service';

@Injectable()
export class AppointmentsService {
  private readonly logger = new Logger(AppointmentsService.name);

  constructor(
    private readonly appointmentsRepository: AppointmentsRepository,
    @Inject(forwardRef(() => PlansService))
    private readonly plansService: PlansService,
  ) {}

  async create(createDto: CreateAppointmentDto): Promise<AppointmentDocument> {
    this.logger.log(`Creating appointment for customer: ${createDto.customerId}`);

    // Kiểm tra xung đột lịch hẹn
    const appointmentDate = new Date(createDto.date);
    const conflictingAppointments = await this.appointmentsRepository.findConflicting(
      createDto.doctorId,
      appointmentDate,
      createDto.timeSlot
    );

    if (conflictingAppointments.length > 0) {
      throw new ConflictException('Time slot is already booked');
    }

    // Nếu có planId, cập nhật plan để đánh dấu time slot đã được book
    if (createDto.planId) {
      try {
        await this.plansService.bookTimeSlot(
          createDto.planId,
          createDto.timeSlot,
          createDto.customerId
        );
      } catch (error) {
        this.logger.error(`Failed to book time slot in plan: ${error.message}`);
        throw error;
      }
    }

    const appointment = await this.appointmentsRepository.create(createDto);
    this.logger.log(`Successfully created appointment: ${appointment.id}`);
    return appointment;
  }

  async findAll(): Promise<AppointmentDocument[]> {
    this.logger.log('Finding all appointments');
    const appointments = await this.appointmentsRepository.findAll();
    this.logger.log(`Found ${appointments.length} appointments`);
    return appointments;
  }

  async findById(id: string): Promise<AppointmentDocument> {
    this.logger.log(`Finding appointment by ID: ${id}`);
    const appointment = await this.appointmentsRepository.findById(id);
    
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    this.logger.log(`Successfully found appointment: ${id}`);
    return appointment;
  }

  async findByDoctorId(doctorId: string): Promise<AppointmentDocument[]> {
    this.logger.log(`Finding appointments for doctor: ${doctorId}`);
    const appointments = await this.appointmentsRepository.findByDoctorId(doctorId);
    this.logger.log(`Found ${appointments.length} appointments for doctor: ${doctorId}`);
    return appointments;
  }

  async findByCustomerId(customerId: string): Promise<AppointmentDocument[]> {
    this.logger.log(`Finding appointments for customer: ${customerId}`);
    const appointments = await this.appointmentsRepository.findByCustomerId(customerId);
    this.logger.log(`Found ${appointments.length} appointments for customer: ${customerId}`);
    return appointments;
  }

  async findByStatus(status: AppointmentStatus): Promise<AppointmentDocument[]> {
    this.logger.log(`Finding appointments with status: ${status}`);
    const appointments = await this.appointmentsRepository.findByStatus(status);
    this.logger.log(`Found ${appointments.length} appointments with status: ${status}`);
    return appointments;
  }

  async findByDateRange(startDate: string, endDate: string): Promise<AppointmentDocument[]> {
    this.logger.log(`Finding appointments between ${startDate} and ${endDate}`);
    const start = new Date(startDate);
    const end = new Date(endDate);
    const appointments = await this.appointmentsRepository.findByDateRange(start, end);
    this.logger.log(`Found ${appointments.length} appointments in date range`);
    return appointments;
  }

  async update(id: string, updateDto: UpdateAppointmentDto): Promise<AppointmentDocument> {
    this.logger.log(`Updating appointment: ${id}`);

    const existingAppointment = await this.appointmentsRepository.findById(id);
    if (!existingAppointment) {
      throw new NotFoundException('Appointment not found');
    }

    // Nếu thay đổi ngày hoặc time slot, kiểm tra xung đột
    if (updateDto.date || updateDto.timeSlot || updateDto.doctorId) {
      const checkDate = updateDto.date ? new Date(updateDto.date) : existingAppointment.date;
      const checkTimeSlot = updateDto.timeSlot || existingAppointment.timeSlot;
      const checkDoctorId = updateDto.doctorId || existingAppointment.doctorId.toString();

      const conflictingAppointments = await this.appointmentsRepository.findConflicting(
        checkDoctorId,
        checkDate,
        checkTimeSlot
      );

      // Loại bỏ appointment hiện tại khỏi danh sách xung đột
      const otherConflicts = conflictingAppointments.filter(apt => apt.id !== id);
      if (otherConflicts.length > 0) {
        throw new ConflictException('Time slot is already booked');
      }
    }

    const updatedAppointment = await this.appointmentsRepository.update(id, updateDto);
    this.logger.log(`Successfully updated appointment: ${id}`);
    return updatedAppointment!;
  }

  async confirmAppointment(id: string, confirmDto: ConfirmAppointmentDto): Promise<AppointmentDocument> {
    this.logger.log(`Confirming appointment: ${id} with status: ${confirmDto.status}`);

    const existingAppointment = await this.appointmentsRepository.findById(id);
    if (!existingAppointment) {
      throw new NotFoundException('Appointment not found');
    }

    // Validate status transition
    if (confirmDto.status === AppointmentStatus.CONFIRMED && existingAppointment.status !== AppointmentStatus.PENDING) {
      throw new BadRequestException('Only pending appointments can be confirmed');
    }

    const updateData: UpdateAppointmentDto = {
      status: confirmDto.status,
    };

    if (confirmDto.notes) {
      updateData.notes = confirmDto.notes;
    }

    const updatedAppointment = await this.appointmentsRepository.update(id, updateData);
    this.logger.log(`Successfully updated appointment status to: ${confirmDto.status}`);
    return updatedAppointment!;
  }

  async cancelAppointment(id: string, reason?: string): Promise<AppointmentDocument> {
    this.logger.log(`Canceling appointment: ${id}`);

    const existingAppointment = await this.appointmentsRepository.findById(id);
    if (!existingAppointment) {
      throw new NotFoundException('Appointment not found');
    }

    if (existingAppointment.status === AppointmentStatus.COMPLETED) {
      throw new BadRequestException('Cannot cancel completed appointment');
    }

    // Nếu có planId, hủy booking trong plan
    if (existingAppointment.planId) {
      try {
        await this.plansService.cancelBooking(
          existingAppointment.planId.toString(),
          existingAppointment.timeSlot,
          existingAppointment.customerId.toString()
        );
      } catch (error) {
        this.logger.warn(`Failed to cancel booking in plan: ${error.message}`);
        // Không throw error ở đây để vẫn có thể hủy appointment
      }
    }

    const updateData: UpdateAppointmentDto = {
      status: AppointmentStatus.CANCELLED,
    };

    if (reason) {
      updateData.notes = `Cancelled: ${reason}`;
    }

    const updatedAppointment = await this.appointmentsRepository.update(id, updateData);
    this.logger.log(`Successfully cancelled appointment: ${id}`);
    return updatedAppointment!;
  }

  async delete(id: string): Promise<void> {
    this.logger.log(`Deleting appointment: ${id}`);

    const appointment = await this.appointmentsRepository.findById(id);
    if (!appointment) {
      throw new NotFoundException('Appointment not found');
    }

    // Nếu appointment chưa hoàn thành và có planId, hủy booking trong plan
    if (appointment.status !== AppointmentStatus.COMPLETED && appointment.planId) {
      try {
        await this.plansService.cancelBooking(
          appointment.planId.toString(),
          appointment.timeSlot,
          appointment.customerId.toString()
        );
      } catch (error) {
        this.logger.warn(`Failed to cancel booking in plan during deletion: ${error.message}`);
      }
    }

    await this.appointmentsRepository.delete(id);
    this.logger.log(`Successfully deleted appointment: ${id}`);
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
    const [total, pending, confirmed, cancelled, completed] = await Promise.all([
      this.appointmentsRepository.count(),
      this.appointmentsRepository.countByStatus(AppointmentStatus.PENDING),
      this.appointmentsRepository.countByStatus(AppointmentStatus.CONFIRMED),
      this.appointmentsRepository.countByStatus(AppointmentStatus.CANCELLED),
      this.appointmentsRepository.countByStatus(AppointmentStatus.COMPLETED),
    ]);

    return { total, pending, confirmed, cancelled, completed };
  }
}

