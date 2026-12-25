// The hours the day grid draws (APPOINTMENT-F01, F19): the calendar's, stretched by whole hours to hold every
// appointment of the day, and never past midnight.
import { describe, expect, it } from 'vitest';

import { appointmentRow } from '../__tests__/rows';
import { drawnHours } from './grid-hours';

const DAY = '2026-10-19';
const CALENDAR = { start: 8, end: 20 };
const from = (start: string, end: string, day = DAY, endDay = day) =>
  appointmentRow({ start: `${day}T${start}:00+02:00`, end: `${endDay}T${end}:00+02:00` });

describe('drawnHours', () => {
  it.each([
    { name: 'none', rows: [], drawn: { start: 8, end: 20 } },
    { name: 'inside the calendar', rows: [from('08:00', '08:30'), from('19:30', '20:00')], drawn: { start: 8, end: 20 } },
    { name: 'after it', rows: [from('20:30', '21:00')], drawn: { start: 8, end: 21 } },
    { name: 'across its end', rows: [from('19:45', '20:15')], drawn: { start: 8, end: 21 } },
    { name: 'before it', rows: [from('06:45', '07:15')], drawn: { start: 6, end: 20 } },
    { name: 'on both sides', rows: [from('07:00', '07:30'), from('10:00', '10:30'), from('21:15', '22:00')], drawn: { start: 7, end: 22 } },
    { name: 'past midnight', rows: [from('23:30', '00:30', DAY, '2026-10-20')], drawn: { start: 8, end: 24 } },
    { name: 'of another day, still on screen while the day chosen loads', rows: [from('22:00', '22:30', '2026-10-18')], drawn: { start: 8, end: 20 } },
  ])('appointments: $name', ({ rows, drawn }) => {
    expect(drawnHours(DAY, CALENDAR, rows)).toEqual(drawn);
  });

  it('the night the clock jumps, up to the time the appointment ends on the wall', () => {
    const row = appointmentRow({ start: '2027-03-28T01:30:00+01:00', end: '2027-03-28T03:30:00+02:00', duration_minutes: 60 });
    expect(drawnHours('2027-03-28', { start: 0, end: 2 }, [row])).toEqual({ start: 0, end: 4 });
  });
});
