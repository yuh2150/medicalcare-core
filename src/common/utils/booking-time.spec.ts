import { assertFutureSlot, dateOnly, validateTimeSlots } from './booking-time';
import { normalizeDateToStartOfDay } from './transformers';

describe('M01/M02/H07 booking dates', () => {
  it.each(['UTC', 'Asia/Ho_Chi_Minh', 'America/New_York'])(
    'normalizes dates identically in %s',
    (zone) => {
      const previous = process.env.TZ;
      try {
        process.env.TZ = zone;
        expect(normalizeDateToStartOfDay({ value: '2027-01-01' })).toBe(
          '2027-01-01',
        );
      } finally {
        if (previous) process.env.TZ = previous;
        else delete process.env.TZ;
      }
    },
  );
  it('rejects invalid calendar dates and timestamps on the date-only contract', () => {
    expect(() => dateOnly('2027-02-30')).toThrow();
    expect(() => dateOnly('2027-01-01T00:00:00Z')).toThrow();
  });
  it('rejects past slot start times in the business timezone', () => {
    expect(() =>
      assertFutureSlot(
        '2027-01-01',
        '09:00-10:00',
        new Date('2027-01-01T02:00:01Z'),
      ),
    ).toThrow();
    expect(() =>
      assertFutureSlot(
        '2027-01-01',
        '10:00-11:00',
        new Date('2027-01-01T02:00:01Z'),
      ),
    ).not.toThrow();
  });
  it('rejects invalid, duplicate, negative and overlapping slots', () => {
    for (const times of [
      ['99:00-10:00'],
      ['10:00-09:00'],
      ['09:00-10:00', '09:00-10:00'],
      ['09:00-11:00', '10:00-12:00'],
    ])
      expect(() =>
        validateTimeSlots(times.map((time) => ({ time }))),
      ).toThrow();
  });
});
