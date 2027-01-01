// The business's own fields in Products (INVENTORY-F01, F02): the list filters by them and writes them in its download,
// and the sheet and the form it opens show those of the product.
import { afterEach, describe, expect, it } from 'vitest';

import { flush, MANAGER, page, product } from '../__tests__/mount-inventory';
import { setup } from '../__tests__/products-page';
import ProductDetailModal from '../components/ProductDetailModal.vue';
import ProductFormModal from '../components/ProductFormModal.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const FIELDS = page([
  { id: 'origin', entity: 'inventory.product', name: 'Origin', field_type: 'text', options: [], is_required: false, sort_order: 0, is_active: true },
  { id: 'vegan', entity: 'inventory.product', name: 'Vegan', field_type: 'boolean', options: [], is_required: false, sort_order: 1, is_active: true },
]);
const COFFEE = product({ field_values: { origin: 'Lugo', vegan: 'true' } });

async function withFields() {
  const s = await setup({ session: MANAGER, attach: true });
  await s.result(s.call, 'base.record_field.list', FIELDS);
  await s.show(page([COFFEE]));
  return s;
}
type Valued = { field_id: string; value: string }[];
const valued = (fields: unknown) => (fields as Valued).map((f) => [f.field_id, f.value]);

describe('ProductsPage: the custom fields of the business', () => {
  it('writes them in the download and filters by a yes or no', async () => {
    const s = await withFields();
    const columns = s.prop<{ key: string; label: string; exportOnly?: boolean }[]>('columns');
    expect(columns.slice(-2).map((c) => [c.key, c.label, c.exportOnly])).toEqual([['field_values.origin', 'Origin', true], ['field_values.vegan', 'Vegan', true]]);
    expect(s.prop<{ key: string }[]>('filterFields').map((f) => f.key)).toEqual(['field:vegan']);
    await s.filter({ 'field:vegan': 'true' });
    await s.clock.advance(150);
    expect(s.client.stream.subscriptions('inventory.product.list').at(-1)?.params).toMatchObject({ field_filters: ['vegan:true'] });
    await s.onNewStream(page([], 0));
    expect(s.testid('inventory-products-empty').text()).toContain('No product matches the search or the filters.');
  });

  it('the sheet and the form show those of the product, and a new one none filled', async () => {
    const s = await withFields();
    await s.act('detail', COFFEE);
    const sheet = s.wrapper.findComponent(ProductDetailModal);
    expect(valued(sheet.props('customFields'))).toEqual([['origin', 'Lugo'], ['vegan', 'true']]);
    expect(document.querySelector('[data-testid="inventory-product-detail-custom-fields"]')?.textContent).toMatch(/Origin\s*Lugo\s*Vegan\s*Yes/);
    await s.act('edit', COFFEE);
    const form = s.wrapper.findComponent(ProductFormModal);
    expect(valued(form.props('customFields'))).toEqual([['origin', 'Lugo'], ['vegan', 'true']]);
    s.table().vm.$emit('add');
    await flush();
    expect(valued(form.props('customFields'))).toEqual([['origin', ''], ['vegan', '']]);
  });
});
