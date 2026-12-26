import { describe, expect, it } from 'vitest';

import { QUOTE } from '../__tests__/quote';
import { atRateNow, rateChanged } from './ratesNow';

const [typed] = QUOTE.lines;
const catalog = { ...typed, tax_category_key: 'product.generic', current_tax_rate: '22.00', invoice_tax_rate: '23.00' };

describe('the rates a quote’s rows take now', () => {
  it('a row takes the rate of what is made with it, and one typed by hand keeps its own', () => {
    expect([catalog, typed].map(atRateNow('current_tax_rate')).map((line) => line.tax_rate)).toEqual(['22.00', '21.00']);
    expect([catalog, typed].map(atRateNow('invoice_tax_rate')).map((line) => line.tax_rate)).toEqual(['23.00', '21.00']);
  });

  it('tells a rate that changed, not one only written another way', () => {
    expect(rateChanged([typed, catalog], 'current_tax_rate')).toBe(true);
    expect(rateChanged([typed, { ...catalog, current_tax_rate: '21' }], 'current_tax_rate')).toBe(false);
    expect(rateChanged([typed], 'invoice_tax_rate')).toBe(false);
  });
});
