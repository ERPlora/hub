import { describe, expect, it } from 'vitest';

import { GENERIC, genericAt } from '../__tests__/category-rates';
import { QUOTE } from '../__tests__/quote';
import { blankLine } from '../components/lines';
import type { CategoryRatesOut } from '../operations/categoryRates';
import type { QuoteOut } from '../operations/quotes';
import { atCategoryRates, ratesBy, taxDiffers } from './categoryRates';

const typed = blankLine(1, '21');
const catalog = { ...blankLine(2, '21'), taxCategoryKey: GENERIC };
const at = (answer: CategoryRatesOut) => atCategoryRates([typed, catalog], ratesBy(answer), 'es');

describe('the rates of the tax categories on a sheet', () => {
  it('an item of the catalog takes the rate and the surcharge of its category, and one typed by hand keeps its own', () => {
    expect(at(genericAt('5.50', '1.40'))).toEqual([typed, { ...catalog, taxRate: '5,5', surchargeRate: '1.40' }]);
  });

  it('the rows stay the same ones while nothing changes on them', () => {
    const rows = [typed, catalog];
    expect(atCategoryRates(rows, ratesBy(genericAt('21.00')), 'es')).toBe(rows);
    expect(atCategoryRates(rows, ratesBy(undefined), 'es')).toBe(rows);
    expect(atCategoryRates(rows, ratesBy(genericAt(null)), 'es')).toBe(rows);
  });

  it('a surcharge that is gone leaves its row', () => {
    const [row] = atCategoryRates([{ ...catalog, surchargeRate: '5.2' }], ratesBy(genericAt('21.00')), 'es');
    expect(row.surchargeRate).toBeUndefined();
  });
});

describe('a quote that saving again would tax another way', () => {
  const kept = (over: Partial<QuoteOut> = {}): QuoteOut => ({ ...QUOTE, lines: [{ ...QUOTE.lines[0], tax_category_key: GENERIC }], ...over });
  const differs = (quote: QuoteOut, answer?: CategoryRatesOut) => taxDiffers(quote, ratesBy(answer), 'en');

  it('is one with another rate, with a surcharge it was saved without or without the one it was saved with', () => {
    const withSurcharge = kept({ total_amount: 96800 + 4160 });
    expect(differs(kept(), genericAt('22.00'))).toBe(true);
    expect(differs(kept(), genericAt('21.00', '5.20'))).toBe(true);
    expect(differs(withSurcharge, genericAt('21.00'))).toBe(true);
    expect(differs(withSurcharge, genericAt('21.00', '5.20'))).toBe(false);
  });

  it('is not one whose rates are the same, not known, or typed by hand', () => {
    expect(differs(kept(), genericAt('21'))).toBe(false);
    expect(differs(kept({ total_amount: 1 }))).toBe(false);
    expect(differs({ ...QUOTE, total_amount: 1 }, genericAt('22.00'))).toBe(false);
  });
});
