// The days of the week beside the dates the assistant's model reads: it gets them wrong when it works them out.
import { describe, expect, it } from 'vitest';

import { nextDays, weekdayTold, withDay, withoutDays } from './assistant-days';

describe('withDay', () => {
  it.each([
    ['2027-01-01', '2027-01-01 (Fri)'],
    ['2027-01-13', '2027-01-13 (Wed)'],
    ['2027-01-13T17:00:00+01:00', '2027-01-13T17:00:00+01:00 (Wed)'],
    ['2027-01-08T00:30:00.123456-05:00', '2027-01-08T00:30:00.123456-05:00 (Fri)'],
    ['2028-02-29T10:00', '2028-02-29T10:00 (Tue)'],
  ])('writes after a date or a moment the day it is as written (%s)', (text, told) => expect(withDay(text)).toBe(told));

  it.each(['2027-02-30', '2026-13-01', '2027-01', 'Cita del 2027-01-13', '21:00', '0001-01-01', ''])(
    'leaves as it is what is no date of the calendar (%s)',
    (text) => expect(withDay(text)).toBe(text),
  );
});

describe('weekdayTold', () => {
  it('says the day a number is, from Monday 0 or, as ISO 8601 does, from Monday 1', () => {
    expect([0, 2, 6].map((day) => weekdayTold(day, 'weekday'))).toEqual(['0 (Mon)', '2 (Wed)', '6 (Sun)']);
    expect([1, 3, 7].map((day) => weekdayTold(day, 'iso_weekday'))).toEqual(['1 (Mon)', '3 (Wed)', '7 (Sun)']);
  });

  it('leaves a number that is no day', () => expect(weekdayTold(9, 'weekday')).toBe(9));
});

describe('withoutDays', () => {
  it('gives back at any depth what the API takes, when the model sends a day as it read it', () => {
    const input = { date: '2027-01-13 (Wed)', days: [{ weekday: '2 (Wed)', from: '10:00' }], at: '2027-01-13T17:00:00+01:00 (Wed)', note: 'Viene el 13 (Wed)', n: null };
    expect(withoutDays(input)).toEqual({ date: '2027-01-13', days: [{ weekday: 2, from: '10:00' }], at: '2027-01-13T17:00:00+01:00', note: 'Viene el 13 (Wed)', n: null });
  });

  it('undoes what is told, whatever the day', () => {
    for (const text of ['2027-01-01', '2027-01-13T17:00:00+01:00']) expect(withoutDays(withDay(text))).toBe(text);
    for (const day of [0, 1, 2, 3, 4, 5, 6]) expect(withoutDays(weekdayTold(day, 'weekday'))).toBe(day);
  });
});

describe('nextDays', () => {
  it('names each day after the one given', () => {
    expect(nextDays('2026-12-31', 3)).toEqual(['Friday 2027-01-01', 'Saturday 2027-01-02', 'Sunday 2027-01-03']);
  });
});
