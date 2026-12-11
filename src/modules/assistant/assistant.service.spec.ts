import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AssistantService } from './assistant.service';
import { AssistantRepository } from './assistant.repository';
import { AssistantEvidenceService } from './assistant-evidence.service';
import { AppointmentsService } from '../appointments/appointments.service';
import { DoctorsService } from '../doctors/doctors.service';
import { SpecialistsService } from '../specialists/specialists.service';
import { PlansService } from '../plans/plans.service';
import { UserRole } from '../../enums/user-role.enum';
import { UserStatus } from '../../enums/user-status.enum';
import { AuthenticatedUser } from '../../common/interfaces/authenticated-user.interface';

describe('assistant authorization and mutations', () => {
  const actor: AuthenticatedUser = {
    id: 'a'.repeat(24),
    email: '',
    phone: '',
    name: '',
    role: UserRole.CUSTOMER,
    status: UserStatus.ACTIVE,
  };
  const repo = {
    record: jest.fn(),
    saveRecord: jest.fn(),
    validDoctors: jest.fn(),
    requestReview: jest.fn(),
  };
  const appointments = {
    create: jest.fn(),
    findByIdForActor: jest.fn(),
    update: jest.fn(),
  };
  let service: AssistantService;
  beforeEach(() => {
    jest.resetAllMocks();
    service = new AssistantService(
      repo as unknown as AssistantRepository,
      {} as AssistantEvidenceService,
      appointments as unknown as AppointmentsService,
      {} as DoctorsService,
      {} as SpecialistsService,
      {} as PlansService,
      new ConfigService({ ASSISTANT_CLINICAL_ENABLED: 'true' }),
    );
  });
  it('keeps clinical tools disabled even for an admin without explicit approval configuration', async () => {
    const closed = new AssistantService(
      repo as unknown as AssistantRepository,
      {} as AssistantEvidenceService,
      appointments as unknown as AppointmentsService,
      {} as DoctorsService,
      {} as SpecialistsService,
      {} as PlansService,
      new ConfigService(),
    );
    const admin = { ...actor, role: UserRole.ADMIN };
    expect(
      closed.catalog(admin).some((item) => item.group === 'clinical'),
    ).toBe(false);
    await expect(
      closed.run({ tool: 'draft_clinical_note' }, admin),
    ).rejects.toThrow('Clinical features are disabled');
  });
  it('does not expose clinical tools to customers', () => {
    expect(
      service
        .catalog(actor)
        .some((item) => item.name === 'draft_clinical_note'),
    ).toBe(false);
  });
  it('requires confirmation before writes', async () => {
    await expect(
      service.run({ tool: 'book_appointment' }, actor),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(appointments.create).not.toHaveBeenCalled();
  });
  it('denies cross-patient record reads', async () => {
    await expect(
      service.run(
        { tool: 'check_allergies', patientId: 'b'.repeat(24) },
        actor,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('does not grant doctors blanket patient access', async () => {
    repo.record.mockResolvedValue({ careTeamIds: [] });
    await expect(
      service.run(
        { tool: 'get_medical_history', patientId: 'b'.repeat(24) },
        { ...actor, role: UserRole.DOCTOR },
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
  it('returns unknown for unrecorded allergies', async () => {
    repo.record.mockResolvedValue(null);
    expect(await service.run({ tool: 'check_allergies' }, actor)).toMatchObject(
      { allergies: null, status: 'not_recorded' },
    );
  });
  it('checks ownership before rescheduling', async () => {
    appointments.findByIdForActor.mockRejectedValue(new ForbiddenException());
    await expect(
      service.run(
        {
          tool: 'reschedule_appointment',
          confirmed: true,
          appointmentId: 'b'.repeat(24),
          doctorId: 'c'.repeat(24),
          planId: 'd'.repeat(24),
          date: '2027-01-01',
          timeSlot: '09:00-10:00',
        },
        actor,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(appointments.update).not.toHaveBeenCalled();
  });
  it('rejects self review', async () => {
    await expect(
      service.run(
        {
          tool: 'request_human_review',
          draftId: 'b'.repeat(24),
          reviewerId: actor.id,
        },
        { ...actor, role: UserRole.DOCTOR },
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repo.requestReview).not.toHaveBeenCalled();
  });
});
