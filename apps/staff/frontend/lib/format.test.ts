// How the staff screens paint and read money, rates, calendar dates and wall-clock times (pages never
// format by hand). Money is whole minor units of the business's currency (its country's, with the decimals
// the server counts it in: `useBusinessMoney`); until the business answers an amount is a dash,
// never in euros by default. A calendar date (`YYYY-MM-DD`) is a day, not an instant, so it is
// painted in UTC and never moves a day; a time is the wall clock of the business (`HH:MM:SS` on the wire),
// painted as the reader's language writes it, the same text its time field shows.
import { describe, expect, it } from 'vitest';

import {
  centsFromText,
  currencySymbol,
  dailyHours,
  dayOfTimeOff,
  formatDate,
  formatMoney,
  formatPercent,
  formatTime,
  hoursSummary,
  type Money,
  moneyText,
} from './format';

const EURO: Money = { currency: 'EUR', decimals: 2 };
const ZLOTY: Money = { currency: 'PLN', decimals: 2 };
const YEN: Money = { currency: 'JPY', decimals: 0 };
/** Intl's no-break spaces as plain ones, to compare what a person reads. */
const plain = (text: string) => text.replace(/\s/g, ' ');

describe('formatMoney', () => {
  it('paints whole minor units in the business\'s currency, in the reader’s language', () => {
    // Intl keeps the amount and the sign together with a no-break space.
    expect(formatMoney(1250, 'es', EURO)).toBe('12,50\u00a0€');
    expect(formatMoney(1250, 'en', EURO)).toBe('€12.50');
    expect(formatMoney(0, 'en', EURO)).toBe('€0.00');
  });

  it('a business in Poland reads złoty, never euros', () => {
    expect(plain(formatMoney(1250, 'es', ZLOTY))).toBe('12,50 zł');
    expect(plain(formatMoney(1250, 'en', ZLOTY))).toBe('zł 12.50');
  });

  it('a business in Japan reads yen with the decimals the server counts (none): 1500 is ¥1,500', () => {
    expect(formatMoney(1500, 'en', YEN)).toBe('¥1,500');
    expect(plain(formatMoney(1500, 'es', YEN))).toBe('1.500 ¥');
  });

  // hub#494: Spanish CLDR waits for five digits; every screen of the Hub groups from four on.
  it('groups the thousands from four digits on, in every language, with or without the currency', () => {
    expect(plain(formatMoney(123456, 'es', EURO))).toBe('1.234,56 €');
    expect(plain(formatMoney(123456789, 'es', EURO))).toBe('1.234.567,89 €');
    expect(formatMoney(123456, 'en', EURO)).toBe('€1,234.56');
    expect(formatMoney(123456, 'es')).toBe('—');
    expect(plain(formatMoney(99999, 'es', EURO))).toBe('999,99 €');
  });

  it('until the business answers, an amount is a dash, never euros', () => {
    expect(formatMoney(1250, 'es')).toBe('—');
    expect(formatMoney(1250, 'en')).toBe('—');
  });
});

describe('currencySymbol (the end of the hourly-rate field)', () => {
  it('the symbol a till of that country prints; nothing until the business answers', () => {
    expect(currencySymbol('es', EURO)).toBe('€');
    expect(currencySymbol('es', ZLOTY)).toBe('zł');
    expect(currencySymbol('en', YEN)).toBe('¥');
    expect(currencySymbol('es')).toBe('');
  });
});

describe('moneyText and centsFromText (the hourly-rate field)', () => {
  it('shows cents as the figure a person types, in their decimal mark', () => {
    expect(moneyText(1250, 'es')).toBe('12,50');
    expect(moneyText(1250, 'en')).toBe('12.50');
    expect(moneyText(0, 'en')).toBe('0.00');
    // What a person types is never grouped, whatever the screen paints: `centsFromText` refuses «1.234,56».
    expect(moneyText(123456, 'es')).toBe('1234,56');
  });

  it('reads what a person types back into whole cents, with a comma or a point', () => {
    expect(centsFromText('12,50')).toBe(1250);
    expect(centsFromText('12.5')).toBe(1250);
    expect(centsFromText(' 9 ')).toBe(900);
    expect(centsFromText('0.015')).toBe(2);
  });

  it('an empty field is no rate (0); what is not a figure is null (the server would refuse it)', () => {
    expect(centsFromText('')).toBe(0);
    expect(centsFromText('  ')).toBe(0);
    expect(centsFromText('doce')).toBeNull();
    expect(centsFromText('1.250,50')).toBeNull();
  });

  it('keeps a negative figure negative, for the server to say why it refuses it under the field', () => {
    expect(centsFromText('-3')).toBe(-300);
  });

  // The rate was read and written on the euro's scale whatever the business's currency.
  it('reads and writes with the decimals of the business\'s currency: in yen «1500» is 1500, not 150000', () => {
    expect(moneyText(1500, 'es', YEN)).toBe('1500');
    expect(moneyText(1500, 'en', YEN)).toBe('1500');
    expect(centsFromText('1500', YEN)).toBe(1500);
    expect(centsFromText('1500', ZLOTY)).toBe(150000);
    expect(moneyText(1250, 'es', ZLOTY)).toBe('12,50');
    expect(centsFromText('12,50', ZLOTY)).toBe(1250);
  });

  it('a figure with more decimals than the currency has is rounded to it (in yen, to the unit)', () => {
    expect(centsFromText('12,5', YEN)).toBe(13);
    expect(centsFromText('0.015', EURO)).toBe(2);
  });

  it('until the business answers, two decimals, as typed', () => {
    expect(moneyText(1250, 'es')).toBe('12,50');
    expect(centsFromText('12,50')).toBe(1250);
  });
});

describe('formatPercent', () => {
  it('paints the commission without trailing zeros, with the sign where the reader’s language puts it', () => {
    expect(formatPercent('12.50', 'es')).toBe('12,5\u00a0%');
    expect(formatPercent('12.50', 'en')).toBe('12.5%');
    expect(formatPercent('10.00', 'en')).toBe('10%');
    expect(formatPercent('0.00', 'en')).toBe('0%');
  });
});

describe('formatDate', () => {
  it('paints a calendar day in the reader’s order, never a day off west of Greenwich', () => {
    expect(formatDate('2026-10-05', 'es')).toBe('05/10/2026');
    expect(formatDate('2026-10-05', 'en')).toBe('10/05/2026');
  });

  it('nothing to show is a dash; what is not a date comes back as it was', () => {
    expect(formatDate(null, 'en')).toBe('—');
    expect(formatDate('', 'en')).toBe('—');
    expect(formatDate('soon', 'en')).toBe('soon');
  });
});

describe('formatTime', () => {
  it('paints a wall-clock time on the clock of the reader’s language, as its time field shows it', () => {
    expect(plain(formatTime('09:00:00', 'en'))).toBe('9:00 AM');
    expect(plain(formatTime('18:00:00', 'en'))).toBe('6:00 PM');
    expect(formatTime('09:00:00', 'es')).toBe('9:00');
    expect(formatTime('13:30', 'es')).toBe('13:30');
  });

  it('no time is empty', () => {
    expect(formatTime(null, 'en')).toBe('');
    expect(formatTime('', 'es')).toBe('');
  });
});

describe('dayOfTimeOff', () => {
  const part = { start_date: '2026-11-10', end_date: '2026-11-10', start_time: '09:00:00', end_time: '13:00:00', is_full_day: false };

  it('the first or the last day of a time-off request, with its hour when it is only part of the day', () => {
    expect(plain(dayOfTimeOff(part, 'start', 'en'))).toBe('11/10/2026 9:00 AM');
    expect(dayOfTimeOff(part, 'end', 'es')).toBe('10/11/2026 13:00');
  });

  it('a whole day, or a part day without its hour, is the day alone', () => {
    expect(dayOfTimeOff({ ...part, end_date: '2026-11-12', is_full_day: true }, 'end', 'en')).toBe('11/12/2026');
    expect(dayOfTimeOff({ ...part, start_time: null }, 'start', 'es')).toBe('10/11/2026');
  });
});

describe('a time off of several days for part of each', () => {
  const several = { start_date: '2026-12-28', end_date: '2026-12-30', start_time: '11:00:00', end_time: '14:00:00', is_full_day: false };

  it('says its days alone, never the hours stuck to the first and the last', () => {
    expect([dayOfTimeOff(several, 'start', 'es'), dayOfTimeOff(several, 'end', 'es')]).toEqual(['28/12/2026', '30/12/2026']);
    expect([dayOfTimeOff(several, 'start', 'en'), dayOfTimeOff(several, 'end', 'en')]).toEqual(['12/28/2026', '12/30/2026']);
  });

  it('has the hours of each day apart, on the clock of the language', () => {
    expect(dailyHours(several, 'es')).toBe('11:00–14:00');
    expect(plain(dailyHours(several, 'en') ?? '')).toBe('11:00 AM–2:00 PM');
  });

  it('one day, whole days or no hours have none apart', () => {
    expect(dailyHours({ ...several, end_date: '2026-12-28' }, 'es')).toBeNull();
    expect(dailyHours({ ...several, is_full_day: true }, 'es')).toBeNull();
    expect(dailyHours({ ...several, start_time: null }, 'es')).toBeNull();
  });
});

describe('hoursSummary (the «Hours» column of Schedules)', () => {
  const short = (day: number) => ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][day];
  const day = (weekday: number, start: string, end: string, pause: [string, string] | null = null) => ({
    weekday,
    start_time: `${start}:00`,
    end_time: `${end}:00`,
    break_start: pause ? `${pause[0]}:00` : null,
    break_end: pause ? `${pause[1]}:00` : null,
  });
  const days = [day(2, '10:00', '16:00'), day(0, '09:00', '18:00', ['13:00', '14:00'])];

  it('says the week at a glance, by weekday, with the break in brackets, on the clock of English', () => {
    expect(hoursSummary(days, short, 'en').map(plain)).toEqual(['Mon 9:00 AM–6:00 PM (1:00 PM–2:00 PM)', 'Wed 10:00 AM–4:00 PM']);
  });

  it('and on the clock of Spanish', () => {
    expect(hoursSummary(days, short, 'es')).toEqual(['Mon 9:00–18:00 (13:00–14:00)', 'Wed 10:00–16:00']);
  });

  it('days in a row with the same hours go together, as opening hours are written: «Mon–Fri»', () => {
    const week = [day(5, '10:00', '14:00'), ...[0, 1, 2, 3, 4].map((weekday) => day(weekday, '09:00', '18:00', ['13:00', '14:00']))];
    expect(hoursSummary(week, short, 'en').map(plain)).toEqual(['Mon–Fri 9:00 AM–6:00 PM (1:00 PM–2:00 PM)', 'Sat 10:00 AM–2:00 PM']);
    expect(hoursSummary([day(5, '10:00', '14:00'), day(6, '10:00', '14:00')], short, 'es')).toEqual(['Sat–Sun 10:00–14:00']);
  });

  it('the same hours on days apart, or the next day with other hours or another break, stay apart', () => {
    const week = [day(0, '09:00', '14:00'), day(1, '09:00', '18:00'), day(2, '09:00', '14:00'), day(3, '09:00', '18:00', ['13:00', '14:00']), day(4, '09:00', '18:00')];
    expect(hoursSummary(week, short, 'es')).toEqual([
      'Mon 9:00–14:00',
      'Tue 9:00–18:00',
      'Wed 9:00–14:00',
      'Thu 9:00–18:00 (13:00–14:00)',
      'Fri 9:00–18:00',
    ]);
    // Tuesday off between two mornings: never «Mon–Wed».
    expect(hoursSummary([day(2, '09:00', '14:00'), day(0, '09:00', '14:00')], short, 'es')).toEqual(['Mon 9:00–14:00', 'Wed 9:00–14:00']);
  });

  it('a week without working days is a dash', () => {
    expect(hoursSummary([], short, 'en')).toEqual(['—']);
  });
});
