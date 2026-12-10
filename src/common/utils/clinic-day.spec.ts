import { calendarDay, clinicClock, zonedMidnight } from './clinic-day';
describe('M01 clinic calendar and reporting boundaries', () => {
  it('uses the clinic date across UTC midnight', () => {
    expect(
      clinicClock(new Date('2026-12-31T18:00:00Z'), 'Asia/Ho_Chi_Minh').date,
    ).toBe('2027-01-01');
    expect(zonedMidnight('2027-01-01', 'Asia/Ho_Chi_Minh').toISOString()).toBe(
      '2026-12-31T17:00:00.000Z',
    );
  });
  it.each([
    ['2027-03-14', 23],
    ['2027-11-07', 25],
  ])('uses the actual length of a DST day %s', (date, hours) => {
    expect(
      (zonedMidnight(calendarDay(date, 1), 'America/New_York').getTime() -
        zonedMidnight(date, 'America/New_York').getTime()) /
        3600000,
    ).toBe(hours);
  });
  it('rejects invalid dates and timezone configuration', () => {
    expect(() => zonedMidnight('2027-02-30')).toThrow();
    expect(() => clinicClock(new Date(), 'Invalid/Zone')).toThrow();
  });
});
