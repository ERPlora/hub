// The products' list hands its table the query it reads with (BASE-F138, REPORTS-F09): the table's «Download» and the
// pieces of its toolbar («Analyze») read the whole list with the search, the filters and the order it has set, never
// the page on screen.
import { listQueryOf } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import { flush, MANAGER, page } from '../__tests__/mount-inventory';
import { LIST, setup } from '../__tests__/products-page';

describe('ProductsPage: the query of the list', () => {
  it('is the products with the search, the filters and the order the list has set, never its page', async () => {
    const s = await setup({ session: MANAGER });
    await s.show(page(LIST.rows, 120));
    await s.testid('inventory-products-page-next').trigger('click');
    s.table().vm.$emit('sortChange', { sort: 'price', dir: 'desc' });
    s.table().vm.$emit('update:search', ' caf ');
    await flush();
    await s.filter({ sku: 'CAF', price_min: '2,20', status: 'needs_tax_setup' });
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'inventory.product.list',
      params: { sku: 'CAF', price_min: 220, status: 'needs_tax_setup', search: 'caf', sort: '-price' },
    });
  });
});

describe('ProductsPage: the file of the list', () => {
  it('writes the stock as the list shows it: empty, never 0, where stock control does not apply (hub#4939)', async () => {
    const s = await setup();
    const stock = s.prop<Array<{ key: string; exportKey?: string }>>('columns').find((column) => column.key === 'stock');
    expect(stock?.exportKey).toBe('tracked_stock');
  });

  // The price paints «32,00 € / 100 g» and the status a switch beside «Sold out»: the file says both in columns of their own.
  it('writes what a price is for and whether the product is on, beside the price and the status', async () => {
    const s = await setup();
    const columns = s.prop<Array<{ key: string; label: string; exportOnly?: boolean }>>('columns');
    expect(columns.map((column) => [column.key, column.label, !!column.exportOnly])).toEqual([
      ['name', 'Name', false],
      ['sku', 'SKU', false],
      ['price', 'Price', false],
      ['price_quantity', 'Price per', true],
      ['pricing_unit', 'Price unit', true],
      ['stock', 'Stock', false],
      ['status', 'Status', false],
      ['is_active', 'Active', true],
    ]);
  });
});
