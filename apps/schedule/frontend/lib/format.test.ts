// How the schedule screens paint an opening span and a calendar day in the reader's language: the
// clock of the language (24 hours in Spanish, AM/PM in English), written as its time fields show it,
// and its day/month order, never moved by the device's time zone (a wall time and a calendar day name
// no instant).
import { describe, expect, it } from 'vitest';

import { formatDate, formatSpan } from './format';

describe('formatSpan', () => {
  it('joins opening and closing with an en dash, each on the clock of the language', () => {
    expect(formatSpan('10:00:00', '14:00:00', 'es')).toBe('10:00–14:00');
    expect(formatSpan('09:05:00', '14:30:00', 'es')).toBe('9:05–14:30');
    expect(formatSpan('22:00:00', '02:00:00', 'en')).toBe('10:00 PM–2:00 AM');
    expect(formatSpan('00:00:00', '09:00:00', 'en')).toBe('12:00 AM–9:00 AM');
  });

  it('leaves what is not a time as it came', () => {
    expect(formatSpan('25:00', 'later', 'en')).toBe('25:00–later');
  });
});

describe('formatDate', () => {
  it('paints a calendar day in the order of the language, never shifted a day', () => {
    expect(formatDate('2026-12-25', 'es')).toBe('25/12/2026');
    expect(formatDate('2026-12-25', 'en')).toBe('12/25/2026');
    expect(formatDate('2026-01-01', 'es')).toBe('01/01/2026');
  });

  it('a dash for none, and what is not a date as it came', () => {
    expect(formatDate(null, 'es')).toBe('—');
    expect(formatDate('', 'es')).toBe('—');
    expect(formatDate('soon', 'es')).toBe('soon');
  });
});
