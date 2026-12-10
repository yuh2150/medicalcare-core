import { ConflictException } from '@nestjs/common';
import { PlansService } from './plans.service';

describe('PlansService booking', () => {
  const plansRepository = {
    reserveTimeSlot: jest.fn(),
  };
  const service = new PlansService(plansRepository as never);

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('rejects a second booking when the atomic reservation update matches nothing', async () => {
    plansRepository.reserveTimeSlot.mockResolvedValue(null);

    await expect(
      service.bookTimeSlot('plan-id', '09:00-10:00', 'customer-id'),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('passes the reservation identity to the atomic repository operation', async () => {
    plansRepository.reserveTimeSlot.mockResolvedValue({ id: 'plan-id' });

    await service.bookTimeSlot('plan-id', '09:00-10:00', 'customer-id');

    expect(plansRepository.reserveTimeSlot).toHaveBeenCalledWith(
      'plan-id',
      '09:00-10:00',
      'customer-id',
      undefined,
    );
  });
});
