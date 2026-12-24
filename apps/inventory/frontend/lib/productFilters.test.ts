// The filters of Products as the table's funnel holds them (by name, as typed) and as
// `inventory.product.list` takes them: price in cents (typed in euros), stock as an exact quantity.
import { describe, expect, it } from 'vitest';

import { filterParams, filtersInUse, PRODUCT_STATUSES, quantityFilterErrors } from './productFilters';

describe('productFilters', () => {
  it('sends name and SKU trimmed, the price in cents and the stock exact', () => {
    expect(filterParams({ name: ' caf ', sku: 'CAF', price_min: '12', price_max: '2,20', stock_min: '1,5', stock_max: '10', status: 'needs_tax_setup' }, 'en')).toEqual({
      name: 'caf',
      sku: 'CAF',
      price_min: 1200,
      price_max: 220,
      stock_min: '1.5',
      stock_max: '10',
      status: 'needs_tax_setup',
    });
  });

  it('«from 12» is twelve euros, never twelve cents', () => {
    expect(filterParams({ price_min: '12' }, 'en')).toEqual({ price_min: 1200 });
    expect(filterParams({ price_max: '1.250,50' }, 'en')).toEqual({ price_max: 125050 });
  });

  it('«Sold out» (INVENTORY-F29) is a status of the funnel, after «Not configured»', () => {
    expect(PRODUCT_STATUSES).toEqual(['active', 'inactive', 'needs_tax_setup', 'sold_out']);
    expect(filterParams({ status: 'sold_out' }, 'en')).toEqual({ status: 'sold_out' });
  });

  it('what it cannot read does not filter, and a status it does not know neither', () => {
    expect(filterParams({ price_min: 'doce', price_max: '1.250', stock_min: 'x', name: '   ', status: 'gone' }, 'en')).toEqual({});
  });

  it('says why a stock end is no quantity; a price it cannot read is the page’s to say, as every amount filter', () => {
    const say = (key: string, params?: Record<string, unknown>) => (params ? `${key} ${JSON.stringify(params)}` : key);
    const errors = (values: Record<string, string>) => quantityFilterErrors(values, { t: say, locale: 'es' });
    expect(errors({ price_min: 'doce', price_max: '1.250', stock_min: '2,5', stock_max: 'x' })).toEqual({ stock_max: 'inventory.common.noQuantity' });
    expect(errors({ stock_min: '1.250', stock_max: '1,2345' })).toEqual({
      stock_min: 'inventory.common.quantityTwoWays {"typed":"1.250","grouped":"1250","decimal":"1,25"}',
      stock_max: 'inventory.common.noQuantity',
    });
    expect(errors({ price_min: '12', stock_min: '3' })).toEqual({});
  });

  it('reads the thousands of a stock end, and one that reads two ways does not filter', () => {
    expect(filterParams({ stock_min: '1.250', stock_max: '1.250,5' }, 'es')).toEqual({ stock_max: '1250.5' });
  });

  it('counts only the filters that really apply', () => {
    expect(filtersInUse({}, 'en')).toBe(0);
    expect(filtersInUse({ sku: 'CAF', price_min: '1', price_max: '2' }, 'en')).toBe(3);
    expect(filtersInUse({ price_min: 'doce' }, 'en')).toBe(0);
  });

  // The price ends are read in the business's money, like the price field: its złoty, never a euro.
  it('reads the price ends in the business’s money: «12,50 zł» filters in Poland, «13,50 €» cannot be read there', () => {
    const PLN = { currency: 'PLN', decimals: 2 };
    const typed = { price_min: '13,50 €', price_max: '12,50 zł' };
    expect(filterParams(typed, 'en', PLN)).toEqual({ price_max: 1250 });
  });
});
