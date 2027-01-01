import { describe, expect, it } from 'vitest';

import { product } from '../__tests__/mount-inventory';
import { fieldsOf, patchOf } from './product-fields';

const EUR = { currency: 'EUR', decimals: 2 };
const READ = { price: 220, cost: 80, initial: '0', threshold: '10', box: null };
const COFFEE = product({ price: 220, cost: 80, low_stock_threshold: '10.000', category_ids: ['c1'], description: 'Hot' }) as unknown as Parameters<typeof patchOf>[0];

describe('the fields of the product form', () => {
  it('opens a new product empty and shown on the website, never sharing its lists', () => {
    const fresh = fieldsOf(null, 'es', EUR);
    expect(fresh).toMatchObject({ name: '', price: '', type: 'physical', track: null, unit: 'ud', website: true, categories: [], allergens: [] });
    expect(fieldsOf(null, 'es', EUR).categories).not.toBe(fresh.categories);
  });

  it('opens a product as a person types it', () => {
    expect(fieldsOf(COFFEE, 'es', EUR)).toMatchObject({ name: 'Coffee', price: '2,20', cost: '0,80', threshold: '10', categories: ['c1'], description: 'Hot' });
  });

  it('an edit sends only what changed', () => {
    const was = fieldsOf(COFFEE, 'es', EUR);
    expect(patchOf(COFFEE, { was, now: was }, READ)).toEqual({ id: COFFEE.id });
    expect(patchOf(COFFEE, { was, now: { ...was, name: ' Tea ', categories: [] } }, { ...READ, price: 300 })).toEqual({ id: COFFEE.id, name: 'Tea', price: 300, category_ids: [] });
  });
});
