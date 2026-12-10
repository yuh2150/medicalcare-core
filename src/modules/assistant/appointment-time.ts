import { BadRequestException } from '@nestjs/common';
import { clinicClock } from '../../common/utils/clinic-day';

export function appointmentInstant(
  day: string,
  timeSlot: string,
  zone = process.env.BOOKING_TIME_ZONE || 'Asia/Ho_Chi_Minh',
): Date {
  const target = Date.parse(`${day}T${timeSlot.slice(0, 5)}:00Z`);
  let instant = new Date(target);
  for (let attempt = 0; attempt < 4; attempt++) {
    const local = clinicClock(instant, zone);
    const offset =
      Date.parse(`${local.date}T${local.time}Z`) - instant.getTime();
    const candidate = new Date(target - offset);
    if (candidate.getTime() === instant.getTime()) return instant;
    instant = candidate;
  }
  throw new BadRequestException(
    'Appointment time does not exist in the clinic timezone',
  );
}
