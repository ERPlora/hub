// How the service screens paint money, rates and dates, with the page language's own format (Intl): minor
// units in the business's currency (flow service-business-currency: its country's, with the decimals the
// server counts it in, never the browser's Intl; a dash until it answers, never the euro by
// default), a discount in basis points as the language writes a percentage, and a day.
import { describe, expect, it } from 'vitest';

import { formatDate, formatMoney, formatPercentBp, type Money, percentFieldText, readPercentBp, sessionsAndDays } from './format';

const plain = (text: string) => text.replace(/[  ]/g, ' ');

const EUR: Money = { currency: 'EUR', decimals: 2 };
const PLN: Money = { currency: 'PLN', decimals: 2 };
/** The yen, without minor units on the server. */
const JPY: Money = { currency: 'JPY', decimals: 0 };
/** The forint: two decimals on the server, none in the browser's Intl. */
const HUF: Money = { currency: 'HUF', decimals: 2 };

describe('formatMoney', () => {
  it('paints whole cents as euros in the page language', () => {
    expect(plain(formatMoney(2250, 'es', EUR))).toBe('22,50 €');
    expect(formatMoney(123456, 'es', EUR)).toMatch(/^1\.234,56\s€$/);
    expect(formatMoney(2250, 'en', EUR)).toBe('€22.50');
    expect(formatMoney(0, 'en', EUR)).toBe('€0.00');
  });

  // hub#657: Spanish CLDR waits for five digits; every screen of the Hub groups from four on.
  it('groups the thousands from four digits on, in every language, with or without the currency', () => {
    expect(formatMoney(123456789, 'es', EUR)).toMatch(/^1\.234\.567,89\s€$/);
    expect(formatMoney(123456, 'en', EUR)).toBe('€1,234.56');
    expect(formatMoney(1500, 'es', JPY)).toMatch(/^1\.500\s¥$/);
    expect(formatMoney(123456, 'es')).toBe('—');
    expect(formatMoney(99999, 'es', EUR)).toMatch(/^999,99\s€$/);
  });

  it('paints minor units in the business currency it is given', () => {
    expect(plain(formatMoney(2250, 'es', PLN))).toBe('22,50 zł');
    expect(plain(formatMoney(2250, 'en', PLN))).toBe('zł 22.50');
    expect(formatMoney(1500, 'en', JPY)).toBe('¥1,500');
  });

  it('counts the minor units with the decimals the server gives, never Intl’s', () => {
    expect(plain(formatMoney(1350, 'es', HUF))).toBe('13,50 Ft');
  });

  it('is a dash until the business answers: never a euro by default', () => {
    expect(formatMoney(2250, 'es')).toBe('—');
    expect(formatMoney(2250, 'en')).toBe('—');
  });
});

describe('formatPercentBp', () => {
  it('paints basis points as the language writes a percentage', () => {
    expect(formatPercentBp(1050, 'es')).toMatch(/^10,5\s%$/);
    expect(formatPercentBp(1000, 'en')).toBe('10%');
    expect(formatPercentBp(1234, 'en')).toBe('12.34%');
  });
});

describe('percentFieldText and readPercentBp', () => {
  it('write basis points for a field and read them back, in the page format', () => {
    expect(percentFieldText(1050, 'es')).toBe('10,5');
    expect(percentFieldText(0, 'en')).toBe('0');
    expect(readPercentBp('10,5')).toBe(1050);
    expect(readPercentBp('12.34')).toBe(1234);
    expect(readPercentBp('')).toBe(0);
  });

  it('say null when it is not a percentage from 0 to 100 with at most two decimals', () => {
    for (const text of ['abc', '101', '10,555', '-1']) expect(readPercentBp(text), text).toBeNull();
  });
});

describe('formatDate', () => {
  it('paints the day of a moment in the page language (no time)', () => {
    expect(formatDate('2026-10-13T10:00:00Z', 'es', 'UTC')).toBe('13 oct 2026');
    expect(formatDate('2026-10-13T10:00:00Z', 'en', 'UTC')).toBe('Oct 13, 2026');
    expect(formatDate(null, 'en', 'UTC')).toBe('');
  });
});

// hub#1147: what a courtesy or a correction moved, each count with vue-i18n's own singular or plural, never «(s)».
describe('sessionsAndDays', () => {
  const said: Record<string, string> = {
    'service.counts.sessions|1': '1 session',
    'service.counts.sessions|2': '2 sessions',
    'service.counts.days|1': '1 day',
    'service.counts.days|30': '30 days',
  };
  const t = (key: string, named?: Record<string, unknown>) => said[`${key}|${String(named?.count)}`] ?? `?${key}`;

  it('asks the catalogue for each count by `count`, so each one picks its own form', () => {
    expect(sessionsAndDays(t, 1, 30)).toEqual({ sessions: '1 session', days: '30 days' });
    expect(sessionsAndDays(t, 2, 1)).toEqual({ sessions: '2 sessions', days: '1 day' });
  });
});
