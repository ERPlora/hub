// How the modifier screens paint a supplement, in the page language (Intl) and in the business's currency (its
// country's, with the decimals the server counts it in): a supplement carries its sign («+1,00 zł», «-0,50 €») and 0
// is «Free»; until the business answers it is only a dash, never a euro by default.
import { describe, expect, it } from 'vitest';

import { formatDelta, type Money } from './format';

const EUR: Money = { currency: 'EUR', decimals: 2 };
const PLN: Money = { currency: 'PLN', decimals: 2 };
const JPY: Money = { currency: 'JPY', decimals: 0 };
const spaced = (text: string) => text.replace(/\s/g, ' ');

describe('format', () => {
  it('a supplement of four figures groups its thousands, with its sign, in both languages (hub#656)', () => {
    expect(spaced(formatDelta(123456, 'es', 'Gratis', EUR))).toBe('+1.234,56 €');
    expect(spaced(formatDelta(-123456, 'es', 'Gratis', EUR))).toBe('-1.234,56 €');
    expect(formatDelta(123456, 'en', 'Free', EUR)).toBe('+€1,234.56');
    expect(formatDelta(-123456, 'en', 'Free', EUR)).toBe('-€1,234.56');
    expect(spaced(formatDelta(123456, 'en', 'Free', PLN))).toBe('+zł 1,234.56');
    expect(formatDelta(123456, 'es', 'Gratis')).toBe('—');
    expect(formatDelta(-123456, 'es', 'Gratis')).toBe('—');
  });

  it('with the decimals the server counts, never the browser’s: 150 yen is ¥150', () => {
    expect(formatDelta(150, 'en', 'Free', JPY)).toBe('+¥150');
  });

  it('until the business answers, only a dash without a sign: never a euro by default', () => {
    expect(formatDelta(-50, 'es', 'Gratis')).toBe('—');
    expect(formatDelta(100, 'en', 'Free')).toBe('—');
  });

  it('a supplement carries its sign in any currency, and 0 is free', () => {
    expect(spaced(formatDelta(100, 'es', 'Gratis', EUR))).toBe('+1,00 €');
    expect(spaced(formatDelta(-50, 'es', 'Gratis', EUR))).toBe('-0,50 €');
    expect(formatDelta(250, 'en', 'Free', EUR)).toBe('+€2.50');
    expect(spaced(formatDelta(100, 'es', 'Gratis', PLN))).toBe('+1,00 zł');
    expect(spaced(formatDelta(-50, 'es', 'Gratis', PLN))).toBe('-0,50 zł');
    expect(formatDelta(0, 'es', 'Gratis', PLN)).toBe('Gratis');
    expect(formatDelta(0, 'en', 'Free')).toBe('Free');
  });
});
