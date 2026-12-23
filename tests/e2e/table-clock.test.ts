// The times of the reservations of the Tables specs (TABLE-F25…F28 in table-flows.sessions-reservations.spec.ts, F31
// in table-flows.spec.ts), chosen from the clock of the run: the plan paints the reservations of the business's
// today and of the first hour after midnight (`shown_before` in apps/table/queries/floor.py), Reserved only from
// `RESERVED_LEAD` before it starts, and the book refuses a time already gone. `madrid(30)` fell on tomorrow from 23:30
// on (and the afternoon one with it), so TABLE-F25 failed in the last half hour of the day.
// flow: TABLE-F25
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { bookingDays, bookingTimes, MARGIN_MINUTES, RESERVED_LEAD_MINUTES, startAfter, untilMidnight, wallTime } from './table-clock';

const QUERIES = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'apps', 'table', 'queries', 'floor.py');
const DAY = '2026-10-28';
const WEDNESDAY = 2;
const MINUTE = 60_000;

/** `clock` of 28 October 2026 in Madrid (CET, UTC+1). */
const at = (clock: string): Date => new Date(`${DAY}T${clock}:00+01:00`);
const minutes = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

describe('bookingTimes', () => {
  it('mirrors the lead of the plan: a reservation paints its table Reserved from RESERVED_LEAD before it', () => {
    const lead = /^RESERVED_LEAD = dt\.timedelta\(minutes=(\d+)\)$/m.exec(readFileSync(QUERIES, 'utf8'));
    expect(lead?.[1]).toBe(String(RESERVED_LEAD_MINUTES));
  });

  for (const clock of ['06:00', '11:59', '12:00', '19:45', '23:29', '23:31', '23:45', '00:05']) {
    it(`at ${clock} both reservations fall today: one within the hour and one of the afternoon`, () => {
      const times = bookingTimes(at(clock));
      expect(times).not.toBeNull();
      const { soon, evening } = times!;
      expect([soon.date, evening.date]).toEqual([DAY, DAY]);
      expect([soon.weekday, evening.weekday]).toEqual([WEDNESDAY, WEDNESDAY]);
      expect(minutes(soon.time)).toBeGreaterThanOrEqual(minutes(clock) + MARGIN_MINUTES);
      expect(minutes(soon.time)).toBeLessThanOrEqual(minutes(clock) + RESERVED_LEAD_MINUTES);
      expect(evening.time >= '12:00').toBe(true);
      expect(minutes(evening.time)).toBeGreaterThanOrEqual(minutes(soon.time));
      // The e2e slot is 00:00–23:59 and takes its start, never its end.
      expect(evening.time < '23:59').toBe(true);
    });
  }

  it('at 23:59 no time of today is left: it says so, and after midnight the times fall on the new day', () => {
    const now = at('23:59');
    expect(bookingTimes(now)).toBeNull();
    expect(untilMidnight(now)).toBe(MINUTE);
    const times = bookingTimes(new Date(now.getTime() + untilMidnight(now)));
    expect(times?.soon).toEqual({ date: '2026-10-29', time: '00:05', weekday: WEDNESDAY + 1 });
    expect(times?.evening).toEqual({ date: '2026-10-29', time: '20:00', weekday: WEDNESDAY + 1 });
  });

  it('every minute of the day either books today or waits less than ten minutes for midnight', () => {
    for (let minute = 0; minute < 24 * 60; minute += 1) {
      const now = new Date(at('00:00').getTime() + minute * MINUTE + 30_000);
      const times = bookingTimes(now);
      if (times) {
        expect([times.soon.date, times.evening.date]).toEqual([DAY, DAY]);
        // The margin counts the seconds of the run too, and no time passes the slot's last start (never «24:00»).
        expect(minutes(times.soon.time) - (minute + 0.5)).toBeGreaterThanOrEqual(MARGIN_MINUTES);
        expect(times.evening.time < '23:59').toBe(true);
      } else expect(untilMidnight(now)).toBeLessThan(10 * MINUTE);
    }
  });

  it('reads the business clock in summer time as well (CEST, UTC+2)', () => {
    const times = bookingTimes(new Date('2026-07-15T23:45:00+02:00'));
    expect(times?.soon).toEqual({ date: '2026-07-15', time: '23:50', weekday: WEDNESDAY });
  });
});

/** The instant a reservation's day and time of 28–29 October 2026 in Madrid (CET) are. */
const startOf = (when: { date: string; time: string }): number => new Date(`${when.date}T${when.time}:00+01:00`).getTime();

describe('startAfter', () => {
  // The Reservations book seats a party booked 5 minutes on, for 40 minutes, and keeps the table for the next one,
  // booked 50 minutes on (reservation-book.spec.ts). Late in the evening the second falls on tomorrow, and the book
  // refuses it on today's date as a time already gone.
  const cases = [
    { clock: '23:12', first: { date: DAY, time: '23:20', weekday: WEDNESDAY }, next: { date: '2026-10-29', time: '00:05', weekday: WEDNESDAY + 1 } },
    { clock: '23:45', first: { date: DAY, time: '23:50', weekday: WEDNESDAY }, next: { date: '2026-10-29', time: '00:35', weekday: WEDNESDAY + 1 } },
  ];
  for (const { clock, first, next } of cases) {
    it(`at ${clock} each start carries the day of its own time`, () => {
      expect(startAfter(at(clock), 5)).toEqual(first);
      expect(startAfter(at(clock), 50)).toEqual(next);
    });
  }

  it('every minute of the day both starts are ahead, on the book’s grid, apart enough and on a day the run opens', () => {
    for (let minute = 0; minute < 24 * 60; minute += 1) {
      const now = new Date(at('00:00').getTime() + minute * MINUTE + 30_000);
      const first = startAfter(now, 5);
      const next = startAfter(now, 50);
      expect(startOf(first) - now.getTime()).toBeGreaterThanOrEqual(5 * MINUTE);
      expect(startOf(first) - now.getTime()).toBeLessThan(10 * MINUTE);
      expect(startOf(next) - startOf(first)).toBeGreaterThanOrEqual(40 * MINUTE);
      expect(startOf(next) - now.getTime()).toBeLessThan(RESERVED_LEAD_MINUTES * MINUTE);
      expect(Number(next.time.slice(3)) % 5).toBe(0);
      expect(bookingDays(now).map((day) => day.date)).toEqual(expect.arrayContaining([first.date, next.date]));
    }
  });

  it('reads the business clock in summer time as well (CEST, UTC+2)', () => {
    expect(startAfter(new Date('2026-07-15T23:45:00+02:00'), 50)).toEqual({ date: '2026-07-16', time: '00:35', weekday: WEDNESDAY + 1 });
  });
});

describe('wallTime', () => {
  it('is the business’s day and time at an instant, to the minute', () => {
    expect(wallTime(new Date(at('23:59').getTime() + 59_000))).toEqual({ date: DAY, time: '23:59', weekday: WEDNESDAY });
    expect(wallTime(new Date('2026-10-28T23:30:00Z'))).toEqual({ date: '2026-10-29', time: '00:30', weekday: WEDNESDAY + 1 });
  });
});

describe('bookingDays', () => {
  it('opens today and tomorrow: a run that waits for midnight books on the new day', () => {
    expect(bookingDays(at('23:45'))).toEqual([
      { date: DAY, weekday: WEDNESDAY },
      { date: '2026-10-29', weekday: WEDNESDAY + 1 },
    ]);
    expect(bookingDays(new Date('2026-12-31T12:00:00+01:00')).map((day) => day.date)).toEqual(['2026-12-31', '2027-01-01']);
  });
});
