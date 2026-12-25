import { describe, expect, it } from 'vitest';

import { readQuantity, sentQuantity } from './quantity';

const thousandths = (text: string, locale = 'es') => {
  const read = readQuantity(text, locale);
  return read.ok ? read.thousandths : read.reason;
};

describe('readQuantity', () => {
  it('reads a figure with up to three decimals, with a comma or a point', () => {
    expect(['1', ' 2,5 ', '2.5', '2.25', '1250', '0,001'].map((text) => thousandths(text))).toEqual([1000, 2500, 2500, 2250, 1250000, 1]);
  });

  it('reads the thousands of a figure that cannot be read otherwise', () => {
    expect(['1.250,5', '1,250.5', '1.234.567', '1 250'].map((text) => thousandths(text))).toEqual([1250500, 1250500, 1234567000, 1250000]);
  });

  it('does not guess a figure whose only mark is the thousands one of the page, with three digits after it', () => {
    expect(readQuantity('2.500', 'es')).toEqual({ ok: false, reason: 'two_ways', grouped: 2500, decimal: 2.5 });
    expect(readQuantity(' 12.500 ', 'es')).toEqual({ ok: false, reason: 'two_ways', grouped: 12500, decimal: 12.5 });
    expect(readQuantity('2,500', 'en')).toEqual({ ok: false, reason: 'two_ways', grouped: 2500, decimal: 2.5 });
    expect(['2. 500', '2 .500'].map((text) => thousandths(text))).toEqual(['two_ways', 'two_ways']);
  });

  it('reads the decimal mark of the page as decimal, as a stored quantity is written back on the sheet', () => {
    expect([thousandths('1,250', 'es'), thousandths('1.125', 'en')]).toEqual([1250, 1125]);
  });

  it('reads as decimal what cannot be thousands', () => {
    expect([thousandths('0.125'), thousandths('1250.125')]).toEqual([125, 1250125]);
  });

  it('refuses what is no quantity', () => {
    expect(['', ' ', 'x', '-1', '1,2345', '1.'].map((text) => thousandths(text))).toEqual(Array(6).fill('not_quantity'));
  });
});

describe('sentQuantity', () => {
  it('writes the figure as the server reads it', () => {
    expect(['1', '1,5', '1.250,5', '0,001'].map((text) => sentQuantity(text, 'es'))).toEqual(['1', '1.5', '1250.5', '0.001']);
  });
});
