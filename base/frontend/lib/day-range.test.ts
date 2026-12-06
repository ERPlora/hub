import { describe, expect, it } from 'vitest';

import { dayRange } from './day-range';

/** What is read: Intl puts thin spaces around a range's dash in some languages. */
const read = (from: string, to: string, locale: string) => dayRange(from, to, locale).replace(/[\u2009\u202f]/g, ' ');

describe('dayRange', () => {
  it('writes the days from one to another as the language writes a range of dates', () => {
    expect(read('2026-12-01', '2026-12-05', 'es')).toBe('1–5 dic 2026');
    expect(read('2026-12-01', '2026-12-05', 'en')).toBe('Dec 1 – 5, 2026');
    expect(read('2026-11-28', '2026-12-05', 'es')).toBe('28 nov – 5 dic 2026');
  });

  it('writes one day once, never the day before whatever the clock', () => {
    expect(read('2026-12-05', '2026-12-05', 'es')).toBe('5 dic 2026');
    expect(read('2026-01-01', '2026-01-01', 'en')).toBe('Jan 1, 2026');
  });

  it('leaves what is no day as it came', () => {
    expect(read('2026-02-30', '2026-03-01', 'es')).toBe('2026-02-30 – 2026-03-01');
  });
});
