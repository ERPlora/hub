// When the last message of a conversation came, as a list of conversations says it (WhatsApp, Gmail, Intercom): the
// time if it is today, «Yesterday», or the day and the month (with the year when it is not this year), on the
// business's clock, whatever the device's zone.
import { describe, expect, it } from 'vitest';

import { listTime } from './list-time';

const MADRID = 'Europe/Madrid';
// 10:30 in Madrid on 12 March 2030.
const NOW = new Date('2030-03-12T09:30:00Z');
const at = (value: string, locale = 'es', timeZone: string | undefined = MADRID) =>
  listTime(value, { locale, yesterday: locale === 'es' ? 'Ayer' : 'Yesterday', timeZone, now: NOW });

describe('listTime', () => {
  it('today: the time alone, in the reader’s language', () => {
    expect(at('2030-03-12T07:05:00Z')).toBe('8:05');
    expect(at('2030-03-12T07:05:00Z', 'en')).toBe('8:05 AM');
  });

  it('yesterday: the word the page gives', () => {
    expect(at('2030-03-11T20:00:00Z')).toBe('Ayer');
    expect(at('2030-03-11T20:00:00Z', 'en')).toBe('Yesterday');
  });

  it('before: the day and the month, and the year when it is not this year', () => {
    expect(at('2030-03-10T12:00:00Z')).toBe('10 mar');
    expect(at('2030-03-10T12:00:00Z', 'en')).toBe('Mar 10');
    expect(at('2029-11-30T12:00:00Z')).toBe('30 nov 2029');
    expect(at('2029-12-31T12:00:00Z', 'en')).toBe('Dec 31, 2029');
  });

  it('the day is the business’s: 23:30 in Madrid is still today there, though it is tomorrow in UTC', () => {
    const late = new Date('2030-03-12T22:30:00Z');
    expect(listTime('2030-03-12T22:15:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: late })).toBe('23:15');
    expect(listTime('2030-03-12T22:15:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: 'UTC', now: late })).toBe('22:15');
  });

  it('yesterday across the end of a month and of a year', () => {
    const newYear = new Date('2030-01-01T09:00:00Z');
    expect(listTime('2029-12-31T09:00:00Z', { locale: 'es', yesterday: 'Ayer', timeZone: MADRID, now: newYear })).toBe('Ayer');
  });

  it('nothing to say: empty; not a date: as it came', () => {
    expect(at('')).toBe('');
    expect(listTime(null, { locale: 'es', yesterday: 'Ayer', timeZone: MADRID })).toBe('');
    expect(at('pronto')).toBe('pronto');
  });
});
