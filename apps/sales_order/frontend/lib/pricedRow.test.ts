import { describe, expect, it } from 'vitest';

import { productRow, unpricedRow } from '../__tests__/mount-sales-order';
import { isPriced } from './pricedRow';

describe('isPriced', () => {
  it('takes a row with its price, its tax rate and its surcharge', () => {
    expect(isPriced(productRow())).toBe(true);
    expect(isPriced(productRow({ price: 0 }))).toBe(true);
  });

  it('leaves out a row that misses any of the three', () => {
    expect(isPriced(unpricedRow())).toBe(false);
    for (const missing of ['price', 'tax_rate', 'surcharge_rate']) {
      expect(isPriced({ ...productRow(), [missing]: null })).toBe(false);
    }
  });
});
