import { BadRequestException } from '@nestjs/common';

export const TIME_SLOT_PATTERN =
  /^([01]\d|2[0-3]):[0-5]\d-([01]\d|2[0-3]):[0-5]\d$/;

export function dateOnly(input: string | Date): string {
  const value =
    input instanceof Date ? input.toISOString().slice(0, 10) : input;
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    Number.isNaN(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  ) {
    throw new BadRequestException(
      'Date must be a valid YYYY-MM-DD calendar date',
    );
  }
  return value;
}

export function validateTimeSlots(slots: { time: string }[]): void {
  if (!slots.length || slots.length > 96)
    throw new BadRequestException('A plan must have between 1 and 96 slots');
  const sorted = [...slots].sort((a, b) => a.time.localeCompare(b.time));
  let previousEnd = '';
  for (const { time } of sorted) {
    if (!TIME_SLOT_PATTERN.test(time))
      throw new BadRequestException('Time slot must use HH:mm-HH:mm');
    const [start, end] = time.split('-');
    if (start >= end || start < previousEnd)
      throw new BadRequestException(
        'Time slots must have positive durations and must not overlap',
      );
    previousEnd = end;
  }
}

export function assertFutureSlot(
  date: string | Date,
  time: string,
  now = new Date(),
): void {
  validateTimeSlots([{ time }]);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: process.env.BOOKING_TIME_ZONE || 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const part = (name: string) =>
    parts.find((value) => value.type === name)?.value ?? '';
  const current = `${part('year')}-${part('month')}-${part('day')}T${part('hour')}:${part('minute')}`;
  if (`${dateOnly(date)}T${time.slice(0, 5)}` <= current)
    throw new BadRequestException('Appointment slot must be in the future');
}
