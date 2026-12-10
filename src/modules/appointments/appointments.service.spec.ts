import { ConflictException, ForbiddenException } from '@nestjs/common';
import { Types } from 'mongoose';
import { AppointmentsService } from './appointments.service';
import { UserRole } from '../../enums/user-role.enum';
import { UserStatus } from '../../enums/user-status.enum';

describe('AppointmentsService ownership', () => {
  const customerId = new Types.ObjectId();
  const appointmentsRepository = {
    findById: jest.fn(),
    findByIdForMutation: jest.fn(),
    findConflicting: jest.fn(),
    assertReferences: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const plansService = {
    assertSlotMatchesAppointment: jest.fn(),
    bookTimeSlot: jest.fn(),
    cancelBooking: jest.fn(),
  };
  const session = {
    withTransaction: jest.fn(async (callback: () => Promise<void>) =>
      callback(),
    ),
    endSession: jest.fn(),
  };
  const connection = { startSession: jest.fn().mockResolvedValue(session) };
  const service = new AppointmentsService(
    appointmentsRepository as never,
    plansService as never,
    connection as never,
  );
  const customer = {
    id: customerId.toString(),
    email: 'customer@example.com',
    phone: '+84901234567',
    role: UserRole.CUSTOMER,
    status: UserStatus.ACTIVE,
    name: 'Customer',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    connection.startSession.mockResolvedValue(session);
    appointmentsRepository.findById.mockResolvedValue({
      _id: new Types.ObjectId(),
      customerId,
      doctorId: { _id: new Types.ObjectId(), name: 'Doctor' },
      planId: null,
      timeSlot: '09:00-10:00',
      date: new Date(Date.now() + 7 * 86400000),
      status: 'pending',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    appointmentsRepository.findByIdForMutation.mockResolvedValue({
      _id: new Types.ObjectId(),
      customerId,
      doctorId: new Types.ObjectId(),
      planId: null,
      timeSlot: '09:00-10:00',
      date: new Date(Date.now() + 7 * 86400000),
      status: 'pending',
    });
  });

  it('allows a customer to read only their own appointment', async () => {
    const appointment = await service.findByIdForActor(
      'appointment-id',
      customer,
    );

    expect(appointment.customerId._id).toBe(customer.id);
  });

  it('rejects a customer reading another customer appointment', async () => {
    await expect(
      service.findByIdForActor('appointment-id', {
        ...customer,
        id: new Types.ObjectId().toString(),
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('aborts an update when reserving the replacement slot fails', async () => {
    appointmentsRepository.findByIdForMutation.mockResolvedValueOnce({
      _id: new Types.ObjectId(),
      customerId,
      doctorId: new Types.ObjectId(),
      planId: new Types.ObjectId(),
      timeSlot: '09:00-10:00',
      date: new Date(Date.now() + 7 * 86400000),
      status: 'pending',
    });
    appointmentsRepository.findConflicting.mockResolvedValue([]);
    plansService.bookTimeSlot.mockRejectedValue(
      new ConflictException('Time slot is already booked'),
    );

    await expect(
      service.update('appointment-id', { timeSlot: '10:00-11:00' }),
    ).rejects.toBeInstanceOf(ConflictException);

    expect(plansService.cancelBooking).toHaveBeenCalledWith(
      expect.any(String),
      '09:00-10:00',
      customerId.toString(),
      session,
    );
    expect(appointmentsRepository.update).not.toHaveBeenCalled();
    expect(session.endSession).toHaveBeenCalled();
  });

  it('does not delete an appointment when releasing its plan slot fails', async () => {
    appointmentsRepository.findByIdForMutation.mockResolvedValueOnce({
      _id: new Types.ObjectId(),
      customerId,
      doctorId: new Types.ObjectId(),
      planId: new Types.ObjectId(),
      timeSlot: '09:00-10:00',
      date: new Date(Date.now() + 7 * 86400000),
      status: 'pending',
    });
    plansService.cancelBooking.mockRejectedValue(
      new ConflictException('Time slot is not booked by this user'),
    );

    await expect(service.delete('appointment-id')).rejects.toBeInstanceOf(
      ConflictException,
    );

    expect(appointmentsRepository.delete).not.toHaveBeenCalled();
  });
});
