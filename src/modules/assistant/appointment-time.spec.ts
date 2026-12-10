import { appointmentInstant } from './appointment-time';

it('uses the clinic timezone for reminder timestamps', () => {
  expect(
    appointmentInstant(
      '2027-01-15',
      '09:00-10:00',
      'Asia/Ho_Chi_Minh',
    ).toISOString(),
  ).toBe('2027-01-15T02:00:00.000Z');
  expect(
    appointmentInstant(
      '2027-01-15',
      '09:00-10:00',
      'America/New_York',
    ).toISOString(),
  ).toBe('2027-01-15T14:00:00.000Z');
});
