import { dateOnly } from './booking-time';

export function clinicClock(
  now = new Date(),
  zone = process.env.BOOKING_TIME_ZONE || 'Asia/Ho_Chi_Minh',
) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const value = (key: string) =>
    parts.find((part) => part.type === key)?.value ?? '';
  return {
    date: `${value('year')}-${value('month')}-${value('day')}`,
    time: `${value('hour')}:${value('minute')}:${value('second')}`,
  };
}
export function calendarDay(date: string, offset: number) {
  return new Date(Date.parse(dateOnly(date)) + offset * 86400000)
    .toISOString()
    .slice(0, 10);
}
export function zonedMidnight(
  date: string,
  zone = process.env.BOOKING_TIME_ZONE || 'Asia/Ho_Chi_Minh',
) {
  const target = Date.parse(dateOnly(date)),
    initial = new Date(target);
  let instant = initial;
  for (let attempt = 0; attempt < 4; attempt++) {
    const local = clinicClock(instant, zone);
    const delta =
      Date.parse(`${local.date}T${local.time}Z`) - instant.getTime();
    const candidate = new Date(target - delta);
    if (candidate.getTime() === instant.getTime()) return candidate;
    instant = candidate;
  }
  throw new Error(
    'Could not determine midnight for configured booking timezone',
  );
}
