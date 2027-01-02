// The products and services of the catalog as a sheet takes them: offered with their price without tax and what they
// are, and the one chosen made an item of one unit, its price typed in the business's money, its category's rate and
// the product or the service it comes from.
import { describe, expect, it } from 'vitest';

import type { CatalogItemOut } from '../../../../frontend/generated/operation-types/invoice';
import { catalogLine, catalogOption } from './catalog';

const EUR = { currency: 'EUR', decimals: 2 };
const SAFFRON: CatalogItemOut = { source: 'product', id: 'p1', description: 'Saffron (100 g)', sku: 'SAF-1', unit_price: 826, tax_rate: '10.00', tax_category_key: 'product.food', no_tax_rule: '' };
const HAIRCUT: CatalogItemOut = { source: 'service', id: 's1', description: 'Haircut', sku: '', unit_price: 1500, tax_rate: '21.00', tax_category_key: 'service.generic', no_tax_rule: '' };
const ADVICE: CatalogItemOut = { ...HAIRCUT, id: 's2', description: 'Tax advice', unit_price: null, tax_rate: null, no_tax_rule: 'No rule for “Service”. Create its rule in Taxes › Rules.' };
const KINDS = { product: 'Product', service: 'Service' };

describe('catalogLine', () => {
  it('makes a product an item of one unit at its price without tax and its category’s rate, naming the product', () => {
    expect(catalogLine(SAFFRON, 'es', EUR)).toEqual({
      kind: 'item',
      description: 'Saffron (100 g)',
      quantity: '1',
      price: '8,26',
      taxRate: '10',
      taxCategoryKey: 'product.food',
      productId: 'p1',
    });
  });

  it('names the service a service comes from, its price in the business’s own decimals', () => {
    expect(catalogLine(HAIRCUT, 'en', EUR)).toMatchObject({ price: '15.00', taxRate: '21', serviceId: 's1' });
    expect(catalogLine(HAIRCUT, 'en', EUR)).not.toHaveProperty('productId');
    expect(catalogLine({ ...HAIRCUT, unit_price: 1200 }, 'en', { currency: 'JPY', decimals: 0 })?.price).toBe('1200');
  });

  it('types its price with every decimal of the business’s money, its trailing zeros too', () => {
    expect(catalogLine({ ...SAFFRON, unit_price: 220 }, 'es', EUR)?.price).toBe('2,20');
  });

  it('makes no item of one whose tax category has no rule: it has neither a price without tax nor a rate', () => {
    expect(catalogLine(ADVICE, 'en', EUR)).toBeNull();
  });
});

describe('catalogOption', () => {
  it('offers each one by its description, with its price without tax and what it is beneath', () => {
    const words = { locale: 'en', money: EUR, kinds: KINDS, noRule: 'Tax rule missing' };
    expect(catalogOption(SAFFRON, words)).toEqual({ id: 'p1', label: 'Saffron (100 g)', hint: '€8.26 · Product' });
    expect(catalogOption(HAIRCUT, words).hint).toBe('€15.00 · Service');
  });

  it('says in the place of the price that one is missing its tax rule', () => {
    const words = { locale: 'en', money: EUR, kinds: KINDS, noRule: 'Tax rule missing' };
    expect(catalogOption(ADVICE, words)).toEqual({ id: 's2', label: 'Tax advice', hint: 'Tax rule missing · Service' });
  });
});
