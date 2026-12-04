// When the last email of a conversation came, as the inbox's list says it: the time if it is today, «Yesterday», or the
// date, always on the business's clock (a tablet on another zone must not move an email by a day).
import { describe, expect, it } from 'vitest';

import { listTime } from './time';

const MADRID = 'Europe/Madrid';
const NOW = new Date('2026-12-03T10:00:00Z'); // 11:00 in Madrid, Thursday 3 December

describe('listTime', () => {
  it('says the time of an email of today, on the business clock', () => {
    expect(listTime('2026-12-03T08:42:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('9:42');
    expect(listTime('2026-12-03T08:42:00Z', { locale: 'en', yesterday: 'Yesterday', timeZone: MADRID, now: NOW })).toBe('9:42 AM');
  });

  it('says «Yesterday» for an email of the day before, also across midnight in the business zone', () => {
    // 23:30 UTC of the 2nd is 00:30 of the 3rd in Madrid: today there, not yesterday.
    expect(listTime('2026-12-02T23:30:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('0:30');
    expect(listTime('2026-12-02T12:00:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('Ayer');
  });

  it('says the day and the month of an older email of this year, and the year of one from another', () => {
    expect(listTime('2026-11-30T12:00:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('30 nov');
    expect(listTime('2025-11-30T12:00:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('30 nov 2025');
  });

  it('says nothing without a time, and gives back what is no time as it came', () => {
    expect(listTime(null, { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('');
    expect(listTime('soon', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: NOW })).toBe('soon');
  });
});
