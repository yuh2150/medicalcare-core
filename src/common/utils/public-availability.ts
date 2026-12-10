import { dateOnly, TIME_SLOT_PATTERN } from './booking-time';
import { clinicClock } from './clinic-day';

/** Availability is a read projection: never change the stored schedule or reservations. */
export function futureSlots<T extends { time: string }>(
  date: Date | string,
  slots: T[],
  now = new Date(),
) {
  const clock = clinicClock(now);
  const day = dateOnly(date);
  const cutoff = `${clock.date}T${clock.time.slice(0, 5)}`;
  return slots.filter(
    (slot) =>
      TIME_SLOT_PATTERN.test(slot.time) &&
      `${day}T${slot.time.slice(0, 5)}` > cutoff,
  );
}
