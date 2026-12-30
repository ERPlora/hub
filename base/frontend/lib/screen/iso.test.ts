// The day and the time a picker field shows, as the assistant writes them back to fill it.
import { afterEach, describe, expect, it } from 'vitest';

import { formatDay } from '../../../../packages/ui/src/components/DateTimeField/pickerValues';
import { formatTimeOfDay } from '../../../../packages/ui/src/components/format/timeOfDay';
import { isoOf } from './iso';

afterEach(() => {
  document.documentElement.lang = '';
});

describe.each(['es', 'en', 'es-ES', 'en-GB', 'es-MX'])('isoOf in a page in %s', (lang) => {
  it('gives back the day the field shows', () => {
    document.documentElement.lang = lang;
    for (const day of ['2026-12-31', '2027-03-04']) expect(isoOf('date', formatDay(day, lang))).toBe(day);
  });

  it('gives back the time the field shows, also at midnight and noon', () => {
    document.documentElement.lang = lang;
    for (const time of ['21:00', '09:05', '00:30', '12:15']) expect(isoOf('time', formatTimeOfDay(time, lang))).toBe(time);
  });
});

describe('isoOf', () => {
  it('leaves an empty field empty', () => {
    expect([isoOf('date', ''), isoOf('time', '')]).toEqual(['', '']);
  });
});
