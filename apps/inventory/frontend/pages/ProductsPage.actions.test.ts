// Inventory → Products, what the list lets you do (WORKBOOK «Productos»):
// «+», import and export CSV, each for whoever may; per row «Details», «Receive stock», «Count stock»,
// «Write off stock» (physical products, with the permission to move stock), «Edit», «Mark sold out» or
// «Put back on sale» (INVENTORY-F29, the «Sold out» mark beside the switch) and «Delete». A row opens its
// sheet. A refused row action is said above the table.
import { IonToggle } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EMPLOYEE, flush, ok, page, product, refusal } from '../__tests__/mount-inventory';
import { api, COFFEE, LIST, MASSAGE, OLD, setup } from '../__tests__/products-page';
import CsvButtons from '../components/CsvButtons.vue';
import ImportPreviewModal from '../components/ImportPreviewModal.vue';
import ProductDetailModal from '../components/ProductDetailModal.vue';
import ProductFormModal from '../components/ProductFormModal.vue';
import StockModal from '../components/StockModal.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), save: vi.fn() }));
vi.mock('@erplora/ui/components', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@erplora/ui/components')>()),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock('../lib/download', () => ({ saveTextFile: mocks.save }));

afterEach(() => {
  mocks.confirm.mockReset();
  mocks.save.mockReset();
  document.body.innerHTML = '';
});

describe('ProductsPage: actions', () => {
  it('per row: Details, Receive, Count, Write off (not for a service), Edit, Delete', async () => {
    const s = await setup();
    await s.show(LIST);
    const actions = s.prop<Array<{ id: string; label: string; hidden?: (row: unknown) => boolean; menuOnly?: boolean }>>('actions');
    // «Details» lives in «⋮», since tapping the row already opens the same sheet: its inline button took
    // the room the «Not configured» chip needs at 1280 once the list grew its «Photo» column.
    expect(actions.map((a) => [a.id, a.label, !!a.menuOnly])).toEqual([
      ['detail', 'Details', true],
      ['receive', 'Receive stock', false],
      ['count', 'Count stock', false],
      ['write_off', 'Write off stock', true],
      ['edit', 'Edit', false],
      ['sold_out', 'Mark sold out', true], ['back_on_sale', 'Put back on sale', true],
      ['hide_from_website', 'Hide from website', true], ['show_on_website', 'Show on website', true],
      ['delete', 'Delete', true],
    ]);
    const stock = actions.filter((a) => ['receive', 'count', 'write_off'].includes(a.id));
    expect(stock.map((a) => [a.hidden?.(COFFEE), a.hidden?.(MASSAGE)])).toEqual([
      [false, true],
      [false, true],
      [false, true],
    ]);
    // Nothing to write off from an article that does not track its stock (WORKBOOK INVENTORY-F15).
    const untracked = product({ id: 'p4', tracks_stock: false, track_stock: false });
    expect(stock.map((a) => [a.id, a.hidden?.(untracked)])).toEqual([
      ['receive', false],
      ['count', false],
      ['write_off', true],
    ]);
  });

  it('INVENTORY-F29: «Mark sold out» on an article on sale, «Put back on sale» on a sold-out one', async () => {
    const s = await setup();
    await s.show(LIST);
    const actions = s.prop<Array<{ id: string; hidden?: (row: unknown) => boolean }>>('actions');
    const SOLD = product({ is_sold_out: true });
    expect(actions.filter((a) => ['sold_out', 'back_on_sale'].includes(a.id)).map((a) => [a.id, a.hidden?.(COFFEE), a.hidden?.(SOLD)])).toEqual([
      ['sold_out', false, true],
      ['back_on_sale', true, false],
    ]);
  });

  it('INVENTORY-F29: the actions mark and unmark it; the list comes back by the stream; a refusal is said above the table', async () => {
    const s = await setup({}, () => ok(product({ is_sold_out: true })));
    await s.show(LIST);
    await s.act('sold_out');
    expect(s.body(s.calls('/api/inventory/products/sold_out')[0])).toEqual({ id: 'p1', sold_out: true });
    await s.act('back_on_sale', product({ is_sold_out: true }));
    expect(s.body(s.calls('/api/inventory/products/sold_out')[1])).toEqual({ id: 'p1', sold_out: false });
    s.net.onApi(api(() => refusal(403, 'permission_denied', 'You do not have permission.')));
    await s.act('sold_out');
    expect(s.testid('inventory-products-page-error').text()).toContain('You do not have permission.');
  });

  it('INVENTORY-F29: a sold-out article keeps its switch on and shows «Sold out» beside it, also to whoever only views', async () => {
    const s = await setup();
    await s.show(page([product({ is_sold_out: true }), MASSAGE, OLD], 3));
    expect(s.testid('inventory-products-sold-out-p1').text()).toBe('Sold out');
    expect(s.testid('inventory-products-sold-out-p2').exists()).toBe(false);
    expect(s.wrapper.findAllComponents(IonToggle)[0].props('modelValue')).toBe(true);
    const viewer = await setup({ session: EMPLOYEE });
    await viewer.show(page([product({ is_sold_out: true })], 1));
    expect([viewer.testid('inventory-products-active-text-p1').text(), viewer.testid('inventory-products-sold-out-p1').text()]).toEqual(['Yes', 'Sold out']);
  });

  it('a row and «Details» open the sheet; its stock buttons open their dialog', async () => {
    const s = await setup();
    await s.show(LIST);
    await s.rows()[0].trigger('click');
    await flush();
    const detail = s.wrapper.findComponent(ProductDetailModal);
    expect([detail.props('open'), (detail.props('product') as { id: string }).id]).toEqual([true, 'p1']);
    detail.vm.$emit('stock', 'count');
    await flush();
    const stock = s.wrapper.findComponent(StockModal);
    expect([detail.props('open'), stock.props('open'), stock.props('kind'), (stock.props('product') as { id: string }).id]).toEqual([
      false,
      true,
      'count',
      'p1',
    ]);
  });

  it('«Receive stock», «Count stock» and «Write off stock» open their dialog with the live product', async () => {
    const s = await setup();
    await s.show(LIST);
    for (const kind of ['receive', 'count', 'write_off']) {
      await s.act(kind);
      const stock = s.wrapper.findComponent(StockModal);
      expect([stock.props('open'), stock.props('kind')]).toEqual([true, kind]);
    }
    await s.show(page([product({ stock: '9.000' }), MASSAGE, OLD], 3), 2);
    expect((s.wrapper.findComponent(StockModal).props('product') as { stock: string }).stock).toBe('9.000');
  });

  it('«+» opens «New product»; «Edit» opens it with the product; the units and the hub setting go along', async () => {
    const s = await setup();
    await s.show(LIST);
    await s.testid('inventory-products-add').trigger('click');
    await flush();
    const form = s.wrapper.findComponent(ProductFormModal);
    expect([form.props('open'), form.props('product'), (form.props('units') as unknown[]).length, form.props('hubTracksStock')]).toEqual([
      true,
      null,
      8,
      true,
    ]);
    await s.act('edit');
    expect((s.wrapper.findComponent(ProductFormModal).props('product') as { id: string }).id).toBe('p1');
  });

  it('«Delete» confirms «Delete product» and deletes; a refusal is said above the table', async () => {
    const s = await setup({}, () => ok({ id: 'p1' }));
    await s.show(LIST);
    mocks.confirm.mockResolvedValue(true);
    await s.act('delete');
    expect(mocks.confirm).toHaveBeenCalledWith({
      title: 'Delete product',
      message: 'Coffee (CAF-1) — will be removed from the catalog (soft delete; its stock movements are kept)',
      confirmLabel: 'Delete',
      tone: 'danger',
    });
    expect(s.body(s.calls('/api/inventory/products/delete')[0])).toEqual({ id: 'p1' });
    s.net.onApi(api(() => refusal(404, 'not_found', 'Not found')));
    await s.act('delete');
    expect(s.testid('inventory-products-page-error').text()).toContain('Not found');
  });

  it('whoever only views: no «+», no CSV, only «Details», «Yes»/«No» instead of the switch', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(LIST);
    expect(s.prop('addable')).toBe(false);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['detail']);
    expect(s.wrapper.findComponent(CsvButtons).props()).toMatchObject({ importable: false, exportable: false });
    expect(s.wrapper.findAllComponents(IonToggle)).toHaveLength(0);
    expect(s.testid('inventory-products-active-text-p1').text()).toBe('Yes');
    expect(s.calls('/api/inventory/config')).toHaveLength(0);
  });
});

describe('ProductsPage: import and export', () => {
  it('exports everything the search and filters find, with the file the server wrote', async () => {
    const s = await setup({}, () => ok({ filename: 'inventario-productos.csv', content_type: 'text/csv', content: '﻿Nombre;SKU\n' }));
    await s.show(LIST);
    await s.filter({ sku: 'CAF', price_min: '2' });
    s.wrapper.findComponent(CsvButtons).vm.$emit('export');
    await flush();
    expect(s.query(s.calls('/api/inventory/products/export')[0])).toEqual({ sku: 'CAF', price_min: '200', sort: 'name' });
    expect(mocks.save).toHaveBeenCalledWith('inventario-productos.csv', '﻿Nombre;SKU\n', 'text/csv', expect.any(Function));
  });

  it('importing a file opens «Check the import» with its columns', async () => {
    const s = await setup({}, (call) =>
      call.url.startsWith('/api/tax/categories')
        ? ok(page([{ key: 'product.generic' }], 1, 1))
        : ok({ dry_run: true, total: 1, ready: 1, created: 0, skipped: 0, failed: 0, rows: [{ line: 2, key: 'CAF-1', status: 'ready', id: null, reason: '' }] }),
    );
    await s.show(LIST);
    s.wrapper.findComponent(CsvButtons).vm.$emit('import', 'Nombre;SKU\nCoffee;CAF-1\n');
    await flush();
    const preview = s.wrapper.findComponent(ImportPreviewModal);
    expect([preview.props('open'), preview.props('mapping'), preview.props('requiredMapped')]).toEqual([true, ['name', 'sku'], true]);
    preview.vm.$emit('cancel');
    await flush();
    expect(s.wrapper.findComponent(ImportPreviewModal).props('open')).toBe(false);
  });

  it('a file without rows says so above the table', async () => {
    const s = await setup();
    await s.show(LIST);
    s.wrapper.findComponent(CsvButtons).vm.$emit('import', 'Nombre;SKU\n');
    await flush();
    expect(s.testid('inventory-products-page-error').text()).toContain('The file has no rows to import.');
  });
});
