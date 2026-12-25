// A quantity field (stock, threshold, received, counted) reads «2,5», «0.532» or «3» into the exact
// decimal the API takes, with the server's rules: at most three decimals, never negative, with both
// marks the rightmost one is the decimal one. Whether it fits the unit's step is the server's to
// say (409 with its field). The count's «Difference» is exact too: counted − current, no floats.
import { describe, expect, it } from 'vitest';

import { quantityDifference, readQuantity as read } from './quantity';

const readQuantity = (text: string, options = {}) => read(text, 'es', options);

describe('readQuantity', () => {
  it('reads the decimal comma or point into the API decimal', () => {
    expect(readQuantity('2,5')).toEqual({ ok: true, value: '2.5' });
    expect(readQuantity('0.532')).toEqual({ ok: true, value: '0.532' });
    expect(readQuantity(' 3 ')).toEqual({ ok: true, value: '3' });
    expect(readQuantity('1.234,5')).toEqual({ ok: true, value: '1234.5' });
  });

  it('does not guess a figure that reads two ways: the thousands mark of the page with three digits after it', () => {
    expect(read('1.250', 'es')).toEqual({ ok: false, twoWays: { grouped: '1250', decimal: '1.250' } });
    expect(read('1,250', 'en')).toEqual({ ok: false, twoWays: { grouped: '1250', decimal: '1.250' } });
    expect([read('1,250', 'es'), read('1.250', 'en'), read('1.234.567', 'es')]).toEqual(['1.250', '1.250', '1234567'].map((value) => ({ ok: true, value })));
  });

  it('an empty field is no quantity', () => {
    expect(readQuantity('')).toEqual({ ok: true, value: null });
  });

  it('what is not a quantity says so: negative, four decimals, letters, two commas', () => {
    for (const text of ['-1', '0,0001', 'x', '1,2,3']) expect(readQuantity(text), text).toEqual({ ok: false });
  });

  it('a field that takes only a quantity above zero refuses a zero however it is written, and nothing else', () => {
    for (const text of ['0', '0,000', '0.0', ' 0 ']) expect(readQuantity(text, { positive: true }), text).toEqual({ ok: false, zero: true });
    expect(readQuantity('0,001', { positive: true })).toEqual({ ok: true, value: '0.001' });
    expect(readQuantity('', { positive: true })).toEqual({ ok: true, value: null });
    expect(readQuantity('x', { positive: true })).toEqual({ ok: false });
    expect(readQuantity('0')).toEqual({ ok: true, value: '0' });
  });
});

describe('quantityDifference', () => {
  it('is counted − current, exact and signed', () => {
    expect(quantityDifference('7', '5.000')).toBe('2');
    expect(quantityDifference('4.5', '5.000')).toBe('-0.5');
    expect(quantityDifference('0.1', '0.200')).toBe('-0.1');
    expect(quantityDifference('3', '3.000')).toBe('0');
    expect(quantityDifference('10', '-2.250')).toBe('12.25');
  });
});
