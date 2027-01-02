import { type OperationFormField, operationRules } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';

import { product } from '../__tests__/mount-inventory';
import { fieldsOf, newProduct, patchOf } from './product-fields';

const EUR = { currency: 'EUR', decimals: 2 };
const READ = { price: 220, cost: 80, initial: null, threshold: '10', box: null };
const COFFEE = product({ price: 220, cost: 80, low_stock_threshold: '10.000', category_ids: ['c1'], description: 'Hot' }) as unknown as Parameters<typeof patchOf>[0];

function field(name: string, said: Partial<OperationFormField>): OperationFormField {
  const none = { min_length: null, max_length: null, minimum: null, maximum: null, options: [], placeholder: '', hint: '', search: null };
  return { name, label: name, kind: 'choice', required: false, default: null, ...none, ...said };
}
const startedWith = (type: string, unit: string, website: boolean) =>
  operationRules({
    operation: 'inventory.product.create',
    fields: [field('product_type', { default: type }), field('unit', { default: unit }), field('show_on_website', { kind: 'switch', default: website })],
  });
const NEW = startedWith('physical', 'ud', true);

describe('the fields of the product form', () => {
  it('opens a new product empty, as the model of a new one starts it, never sharing its lists', () => {
    const fresh = newProduct(NEW);
    expect(fresh).toMatchObject({ name: '', price: '', type: 'physical', track: null, unit: 'ud', website: true, categories: [], allergens: [] });
    expect(newProduct(NEW).categories).not.toBe(fresh.categories);
    expect(newProduct(startedWith('service', 'kg', false))).toMatchObject({ type: 'service', unit: 'kg', website: false });
  });

  it('opens a product as a person types it', () => {
    expect(fieldsOf(COFFEE, 'es', EUR)).toMatchObject({ name: 'Coffee', price: '2,20', cost: '0,80', threshold: '10', categories: ['c1'], description: 'Hot' });
  });

  it('an edit sends only what changed', () => {
    const was = fieldsOf(COFFEE, 'es', EUR);
    expect(patchOf(COFFEE, { was, now: was }, READ)).toEqual({ id: COFFEE.id });
    expect(patchOf(COFFEE, { was, now: { ...was, name: ' Tea ', categories: [] } }, { ...READ, price: 300 })).toEqual({ id: COFFEE.id, name: 'Tea', price: 300, category_ids: [] });
  });

  it('an emptied threshold is no change: the product keeps its own', () => {
    const was = fieldsOf(COFFEE, 'es', EUR);
    expect(patchOf(COFFEE, { was, now: { ...was, threshold: '' } }, { ...READ, threshold: null })).toEqual({ id: COFFEE.id });
  });
});
