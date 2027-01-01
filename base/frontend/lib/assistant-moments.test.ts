// A moment an operation answered, on the clock of the business: the model repeats the hour it reads.
import { describe, expect, it } from 'vitest';

import { momentOf } from './assistant-moments';

const told = (text: string, zone: string | undefined = 'Europe/Madrid') => momentOf(text, zone);

describe('momentOf', () => {
  it('is written on the clock of the business, with its offset', () => {
    expect(told('2026-12-31T07:17:06Z')).toBe('2026-12-31T08:17:06+01:00');
    expect(told('2026-07-01T22:30:00Z')).toBe('2026-07-02T00:30:00+02:00');
  });

  it.each([
    ['America/New_York', '2026-12-31T02:17:06.123456-05:00'],
    ['Asia/Kolkata', '2026-12-31T12:47:06.123456+05:30'],
    ['UTC', '2026-12-31T07:17:06.123456+00:00'],
  ])('is the same moment, to the microsecond, when the model sends it back (%s)', (zone, written) => {
    const moment = '2026-12-31T07:17:06.123456Z';
    expect(told(moment, zone)).toBe(written);
    expect(Date.parse(written)).toBe(Date.parse(moment));
  });

  it('is on the clock of the device while the zone of the business is not known', () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    expect(momentOf('2026-12-31T07:17:06Z', undefined)).toBe(told('2026-12-31T07:17:06Z', device));
  });

  it.each(['La cita del 2026-12-31T07:17:06Z', '2026-12-31T08:17:06+01:00', '2026-12-31T08:17', '2026-13-45T07:17:06Z', '0001-01-01T00:00:00Z'])(
    'leaves as it is a text that is not a moment in UTC the calendar has (%s)',
    (text) => expect(told(text)).toBe(text),
  );
});
