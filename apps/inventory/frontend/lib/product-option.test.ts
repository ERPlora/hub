// A product of Inventory offered in another app's picker (a menu's choices, a price list's product): by id, named,
// with its SKU and its price as hint, the price saying what it is for when that is not one unit (hub#3632).
import { describe, expect, it } from 'vitest';

import { type OfferedProduct, productOption } from './product-option';

const EUR = { currency: 'EUR', decimals: 2 };
const plain = (text: string | undefined) => text?.replace(/[\u00a0\u202f]/g, ' ');

describe('productOption', () => {
  it('names the product, with its SKU and its price as hint', () => {
    const option = productOption({ id: 'p1', name: 'Hake', sku: 'HAK', price: 1400, price_quantity: '1.000', pricing_unit: 'ud' }, 'es', EUR);
    expect({ ...option, hint: plain(option.hint) }).toEqual({ id: 'p1', label: 'Hake', hint: 'HAK · 14,00 €' });
  });

  it('a product sold by a measure says what its price is for', () => {
    const prawns: OfferedProduct = { id: 'p2', name: 'Prawns', sku: 'GAM', price: 3200, price_quantity: '1.000', pricing_unit: 'kg' };
    expect(plain(productOption(prawns, 'en', EUR).hint)).toBe('GAM · €32.00 / kg');
  });

  it('the price is a dash until the business says its money', () => {
    const hake: OfferedProduct = { id: 'p1', name: 'Hake', sku: 'HAK', price: 1400, price_quantity: '1.000', pricing_unit: 'kg' };
    expect(productOption(hake, 'en').hint).toBe('HAK · —');
  });
});
