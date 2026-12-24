// «New product» and «Edit product» (INVENTORY-F01, INVENTORY-F02): the SKU may be left empty, and «Save» stays
// on: pressed with something missing, it marks it.
import { afterEach, describe, expect, it } from 'vitest';

import { markedOnPress } from '../../../../base/frontend/__tests__/missing';
import { ok, product } from '../__tests__/mount-inventory';
import { setup } from '../__tests__/product-form';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('ProductFormModal: what is missing to save', () => {
  it('a new product is saved without a SKU, and the field says it is numbered on its own', async () => {
    const s = await setup();
    expect(s.el('inventory-product-sku')?.helperText).toBe('Leave it empty to number it automatically (10000, 10001…).');
    await s.type('inventory-product-name', 'Cheesecake');
    await s.type('inventory-product-price', '4,50');
    await s.choose('inventory-product-tax', 'product.generic');
    expect(s.el('inventory-product-form-submit')?.disabled).toBe(false);
    s.net.onApi(() => ok(product({ sku: '10000' }), 201));
    await s.submit();
    expect(s.sent('/api/inventory/products')).toMatchObject({ name: 'Cheesecake', sku: '', price: 450 });
    expect(s.wrapper.emitted('update:open')).toEqual([[false]]);
  });

  it('«Save» stays on and, pressed, marks the name and the tax category still missing, and sends nothing', async () => {
    const s = await setup();
    expect(await markedOnPress(s.el('inventory-product-form-submit'))).toEqual(['name', 'tax_category_key']);
    expect(s.el('inventory-product-name')?.errorText).toBe('Fill in this field.');
    await s.type('inventory-product-name', 'Cheesecake');
    expect(await markedOnPress(s.el('inventory-product-form-submit'))).toEqual(['tax_category_key']);
    expect(s.calls('/api/inventory/products')).toEqual([]);
  });

  it('editing: an emptied name and a tax category Taxes no longer offers are marked too', async () => {
    const s = await setup({ product: product({ needs_tax_setup: true, tax_category_key: 'old.deactivated' }) });
    expect(await markedOnPress(s.el('inventory-product-form-submit'))).toEqual(['tax_category_key']);
    await s.type('inventory-product-name', '');
    expect(await markedOnPress(s.el('inventory-product-form-submit'))).toEqual(['name', 'tax_category_key']);
  });

  it('while the business has not said its currency, «Save» waits without blaming a field', async () => {
    const s = await setup({}, { business: null });
    await s.type('inventory-product-name', 'Cheesecake');
    await s.choose('inventory-product-tax', 'product.generic');
    expect(s.el('inventory-product-form-submit')?.disabled).toBe(true);
    expect(s.el('inventory-product-name')?.errorText).toBeFalsy();
  });

  it('speaks Spanish', async () => {
    const s = await setup({}, { locale: 'es' });
    expect(s.el('inventory-product-sku')?.helperText).toBe('Déjalo vacío para numerarlo solo (10000, 10001…).');
    await s.submit();
    expect(s.el('inventory-product-name')?.errorText).toBe('Rellena este campo.');
  });
});
