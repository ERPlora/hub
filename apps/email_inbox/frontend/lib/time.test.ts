// When the last email of a conversation came, as the inbox's list says it: the time if it is today, «Yesterday», or the
// date, always on the business's clock (a tablet on another zone must not move an email by a day). And when each email
// of a thread came, as short as a mail program says it: the time if it is today, the day of the week and the time for
// the six days before, and the date before that.
import { describe, expect, it } from 'vitest';

import { listTime, scheduledFor, threadTime } from './time';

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

describe('threadTime', () => {
  const es = { locale: 'es', timeZone: MADRID, now: NOW };
  it('says the time of an email of today', () => {
    expect(threadTime('2026-12-03T08:42:00Z', es)).toBe('9:42');
    expect(threadTime('2026-12-03T08:42:00Z', { ...es, locale: 'en' })).toBe('9:42 AM');
  });

  it('says the day of the week and the time for the six days before', () => {
    expect(threadTime('2026-12-02T12:00:00Z', es)).toBe('mié 13:00');
    expect(threadTime('2026-12-02T12:00:00Z', { ...es, locale: 'en' })).toBe('Wed 1:00 PM');
    expect(threadTime('2026-11-27T12:00:00Z', es)).toBe('vie 13:00');
  });

  it('says the date of an older one, with the year when it is another', () => {
    expect(threadTime('2026-11-26T12:00:00Z', es)).toBe('26 nov');
    expect(threadTime('2025-11-30T12:00:00Z', es)).toBe('30 nov 2025');
  });
});

describe('scheduledFor', () => {
  it('says the day and the time a scheduled email leaves, on the business clock and in the reader’s language', () => {
    expect(scheduledFor('2026-12-16T07:00:00Z', { locale: 'es', timeZone: MADRID })).toEqual({ day: '16/12', time: '8:00' });
    expect(scheduledFor('2026-12-16T07:00:00Z', { locale: 'en', timeZone: MADRID })).toEqual({ day: '12/16', time: '8:00 AM' });
  });

  it('keeps 8:00 on the business clock on either side of the change to summer time', () => {
    expect(scheduledFor('2026-03-28T07:00:00Z', { locale: 'es', timeZone: MADRID })).toEqual({ day: '28/3', time: '8:00' });
    expect(scheduledFor('2026-03-29T06:00:00Z', { locale: 'es', timeZone: MADRID })).toEqual({ day: '29/3', time: '8:00' });
  });
});
