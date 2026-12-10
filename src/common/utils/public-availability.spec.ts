import { futureSlots } from './public-availability';

describe('M01/H07 public availability', () => {
  const priorZone = process.env.BOOKING_TIME_ZONE;
  afterEach(() => {
    if (priorZone === undefined) delete process.env.BOOKING_TIME_ZONE;
    else process.env.BOOKING_TIME_ZONE = priorZone;
  });
  it('uses the clinic clock and excludes slots already started without changing stored booking state', () => {
    process.env.BOOKING_TIME_ZONE = 'Asia/Ho_Chi_Minh';
    const slots = [
      { time: '08:00-09:00', isBooked: false },
      { time: '09:00-10:00', isBooked: false },
      { time: '10:00-11:00', isBooked: true },
    ];
    const original = JSON.stringify(slots);
    expect(
      futureSlots('2027-01-01', slots, new Date('2027-01-01T02:00:00Z')),
    ).toEqual([slots[2]]);
    expect(JSON.stringify(slots)).toBe(original);
    expect(
      futureSlots('2026-12-31', slots, new Date('2027-01-01T02:00:00Z')),
    ).toEqual([]);
  });
});
