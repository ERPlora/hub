import { afterEach, describe, expect, it } from 'vitest';

import { ok, product } from '../__tests__/mount-inventory';
import { setup } from '../__tests__/product-form';

afterEach(() => {
  document.body.innerHTML = '';
});

const FIELD = 'inventory-product-box-weight';
const UNIT = 'inventory-product-unit';

describe('ProductFormModal: approximate weight per box (INVENTORY-F26)', () => {
  it('asks for it only while the product is measured by weight', async () => {
    const s = await setup();
    expect(s.el(FIELD)).toBeNull();

    await s.pick(UNIT, 'kg');
    expect(s.el(FIELD)?.label).toBe('Approximate weight per box (kg)');
    await s.pick(UNIT, 'g');
    expect(s.el(FIELD)).not.toBeNull();
    await s.pick(UNIT, 'l');
    expect(s.el(FIELD)).toBeNull();
  });

  it('creates a product sold by the kilo with the weight typed with a comma', async () => {
    const s = await setup();
    await s.fillRequired();
    await s.pick(UNIT, 'kg');
    await s.type(FIELD, '5,5');
    s.net.onApi(() => ok(product({ unit: 'kg', box_weight: '5.500' }), 201));
    await s.submit();

    expect(s.sent('/api/inventory/products')).toMatchObject({ unit: 'kg', box_weight: '5.5' });
  });

  it('creates it without a weight when the field is left empty or the unit is not a weight', async () => {
    const s = await setup();
    await s.fillRequired();
    await s.pick(UNIT, 'kg');
    s.net.onApi(() => ok(product({ unit: 'kg' }), 201));
    await s.submit();
    expect(s.sent('/api/inventory/products').box_weight).toBeNull();

    const other = await setup();
    await other.fillRequired();
    other.net.onApi(() => ok(product(), 201));
    await other.submit();
    expect(other.sent('/api/inventory/products').box_weight).toBeNull();
  });

  it('opens with the weight it has, sends only its change and sends null to remove it', async () => {
    const loin = product({ unit: 'kg', pricing_unit: 'kg', box_weight: '5.000' });
    const s = await setup({ product: loin });
    expect(s.el(FIELD)?.value).toBe('5');

    await s.type(FIELD, '6,25');
    s.net.onApi(() => ok({ ...loin, box_weight: '6.250' }));
    await s.submit();
    expect(s.sent('/api/inventory/products/update')).toEqual({ id: 'p1', box_weight: '6.25' });

    const again = await setup({ product: loin });
    await again.type(FIELD, '');
    again.net.onApi(() => ok({ ...loin, box_weight: null }));
    await again.submit();
    expect(again.sent('/api/inventory/products/update')).toEqual({ id: 'p1', box_weight: null });
  });

  it('says a weight of zero under the field and saves nothing while it is there, on an edit and on a new product', async () => {
    const loin = product({ unit: 'kg', pricing_unit: 'kg', box_weight: '5.000' });
    for (const zero of ['0', '0,000']) {
      const s = await setup({ product: loin });
      await s.type(FIELD, zero);
      await s.submit();
      expect(s.el(FIELD)?.errorText, zero).toBe('Type a quantity greater than 0.');
      expect(s.calls('/api/inventory/products/update'), zero).toHaveLength(0);
    }

    const created = await setup();
    await created.fillRequired();
    await created.pick(UNIT, 'kg');
    await created.type(FIELD, '0');
    await created.submit();
    expect(created.el(FIELD)?.errorText).toBe('Type a quantity greater than 0.');
    expect(created.calls('/api/inventory/products')).toHaveLength(0);
  });

  it('takes the reason away once the weight is corrected or emptied', async () => {
    const loin = product({ unit: 'kg', pricing_unit: 'kg', box_weight: '5.000' });
    const s = await setup({ product: loin });
    await s.type(FIELD, '0');
    await s.submit();
    expect(s.el(FIELD)?.errorText).toBe('Type a quantity greater than 0.');

    await s.type(FIELD, '');
    expect(s.el(FIELD)?.errorText).toBeFalsy();
    await s.type(FIELD, '0');
    expect(s.el(FIELD)?.errorText).toBe('Type a quantity greater than 0.');
    await s.type(FIELD, '4,5');
    expect(s.el(FIELD)?.errorText).toBeFalsy();
    s.net.onApi(() => ok({ ...loin, box_weight: '4.500' }));
    await s.submit();
    expect(s.sent('/api/inventory/products/update')).toEqual({ id: 'p1', box_weight: '4.5' });
  });

  it('says a weight it cannot read under the field and does not save', async () => {
    const s = await setup();
    await s.fillRequired();
    await s.pick(UNIT, 'kg');
    await s.type(FIELD, 'about five');
    await s.submit();

    expect(s.el(FIELD)?.errorText).toBe('This is not a quantity. Type a figure with up to three decimals, for example 2.5.');
    expect(s.calls('/api/inventory/products')).toHaveLength(0);
  });

  it('reads in Spanish', async () => {
    const s = await setup({}, { locale: 'es' });
    await s.pick(UNIT, 'kg');
    expect(s.el(FIELD)?.label).toBe('Peso aproximado por caja (kg)');
    await s.fillRequired();
    await s.type(FIELD, '0');
    await s.submit();
    expect(s.el(FIELD)?.errorText).toBe('Escribe una cantidad mayor que 0.');
  });
});
