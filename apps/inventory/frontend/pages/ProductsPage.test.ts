// Inventory → Products (WORKBOOK «Productos», INVENTORY-F01–F05, F08, F09, F11, F13–F15, F20): the
// live `inventory.product.list` — Name, SKU, Price, Stock («—» without stock control) and Status (a
// switch, «Yes»/«No» for whoever cannot change products, or «Not configured · Missing tax category»)
// —, «Search product…», sort by column, the filters behind the table's funnel (name, SKU, price and stock
// ranges, status), 50 a page.
import { EmptyState } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import type { DataTableColumn } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { IonToggle } from '@ionic/vue';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { business, EMPLOYEE, errorFrame, flush, ok, page, POLISH, product, refusal, subId } from '../__tests__/mount-inventory';
import { api, COFFEE, LIST, MASSAGE, OLD, setup } from '../__tests__/products-page';
import { itReadsAmountFiltersAsTheHub } from '../../../../base/frontend/__tests__/amount-filter';
import ProductFormModal from '../components/ProductFormModal.vue';
import { formatMoney } from '../lib/format';
import source from './ProductsPage.vue?raw';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

afterEach(() => {
  document.body.innerHTML = '';
});

/** The table's box on a 390 px phone: the page's 16 px padding each side and the table's border. */

describe('ProductsPage: the list', () => {
  it('is the inventory page on its Products tab, following the products by name, 50 a page', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Inventory');
    expect(s.params('inventory.product.list')).toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
    await s.show(LIST);
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, rowClickable: true, pageSize: 50, total: 3, addable: true });
    expect(s.prop('searchPlaceholder')).toBe('Search product…');
  });

  it('paints Name (with its photo), SKU, Price, Stock («—» without stock control) and Status, sortable but Status', async () => {
    const s = await setup();
    await s.show(LIST);
    const painted = s.prop<Array<{ key: string; label: string; sortable?: boolean; exportOnly?: boolean }>>('columns').filter((c) => !c.exportOnly);
    expect(painted.map((c) => [c.key, c.label, !!c.sortable])).toEqual([
      ['name', 'Name', true],
      ['sku', 'SKU', true],
      ['price', 'Price', true],
      ['stock', 'Stock', true],
      ['status', 'Status', false],
    ]);
    expect(s.rows()[0].text()).toContain(formatMoney(220, 'en', { currency: 'EUR', decimals: 2 }));
    // The stock has its own hook, exact: a SKU may contain the same figure.
    expect(s.wrapper.findAll('[data-testid="inventory-product-stock"]').map((c) => c.text())).toEqual(['5', '—', '5']);
  });

  // hub#3632: a product sold by a measure is priced for an amount of it, and its price says which («€32.00 / kg»).
  it('a product sold by weight shows what its price is for: a kilo, or a hundred grams', async () => {
    const s = await setup();
    const prawns = product({ id: 'p7', name: 'Prawns', sku: 'GAM-1', price: 3200, unit: 'kg', pricing_unit: 'kg' });
    const saffron = product({ id: 'p8', name: 'Saffron', sku: 'AZA-1', price: 650, unit: 'g', price_quantity: '100.000', pricing_unit: 'g' });
    await s.show(page([prawns, saffron, product()], 3));
    expect([rowCells(s.wrapper, 'p7')[2], rowCells(s.wrapper, 'p8')[2], rowCells(s.wrapper, 'p1')[2]]).toEqual([
      '€32.00 / kg',
      '€6.50 / 100 g',
      '€2.20',
    ]);
  });

  // INVENTORY-F32: before the name, in its own cell, the photo's thumbnail, or the products' icon when it has none.
  it('each row shows the photo’s thumbnail before the name, in its cell, or the products’ icon', async () => {
    const s = await setup();
    const url = '/p/catalog/hospitality/americano.webp';
    const coffee = product({ image: 'catalog:hospitality/americano', image_url: url });
    const massage = { ...MASSAGE, image_url: '' };
    await s.show(page([coffee, massage], 2));
    const name = s.prop<Array<DataTableColumn<typeof coffee>>>('columns')[0];
    expect([name.identity?.image?.(coffee), name.identity?.image?.(massage), name.identity?.icon?.(massage)]).toEqual([url, '', 'ion:cube-outline']);
    const [withPhoto, withoutPhoto] = s.rows();
    expect(withPhoto.findAll('img').map((img) => img.attributes('src'))).toEqual([url]);
    expect(withoutPhoto.find('img').exists()).toBe(false);
    expect(rowCells(s.wrapper, 'p1')[0], 'the name’s cell, not a column of its own').toBe('Coffee');
    expect(rowCells(s.wrapper, 'p2')[0]).toBe('Massage');
  });

  describe('on a phone', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each([390, 375, 360])('at %i px keeps the name and the stock, the row’s buttons folded into «⋮»; the SKU and the price wait under the row', async (windowPx) => {
      layOutPhone(windowPx);
      const s = await setup();
      await s.show(LIST);
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Stock']);
      expect(await openRow(s.wrapper, 'p1')).toMatchObject({ SKU: 'CAF-1', Price: '€2.20' });
    });

    it.each([390, 375, 360])('at %i px whoever only looks keeps the stock in the table too', async (windowPx) => {
      layOutPhone(windowPx);
      const s = await setup({ session: EMPLOYEE });
      await s.show(LIST);
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Stock']);
    });
  });

  it('Status: a switch for whoever can change products; «Not configured» opens the edit form', async () => {
    const s = await setup();
    await s.show(LIST);
    const toggles = s.wrapper.findAllComponents(IonToggle);
    expect(toggles.map((t) => [t.attributes('data-testid'), t.props('modelValue')])).toEqual([
      ['inventory-products-active-p1', true],
      ['inventory-products-active-p2', true],
    ]);
    const chip = s.testid('inventory-products-unconfigured-p3');
    expect(chip.find('span').text()).toBe('Not configured · Missing tax category');
    // Cut to «…» in a narrow column, its whole text stays on hand.
    expect(chip.attributes('title')).toBe('Not configured · Missing tax category');
    await chip.trigger('click');
    await flush();
    const form = s.wrapper.findComponent(ProductFormModal);
    expect([form.props('open'), (form.props('product') as { id: string }).id]).toEqual([true, 'p3']);
  });

  it('Status keeps the room to read «Not configured» only while a row carries it, and a refresh leaves the columns alone', async () => {
    const s = await setup();
    const columns = () => s.prop<Array<{ key: string; minWidth?: string }>>('columns');
    const floor = () => columns().find((c) => c.key === 'status')?.minWidth;
    await s.show(page([COFFEE, MASSAGE], 2));
    expect(floor(), 'a list of switches fits the common floor').toBeUndefined();

    await s.show(LIST, 2);
    expect(floor(), 'its icon, «Not configured» whole and «…»').toBe('12rem');
    expect(columns().filter((c) => c.minWidth).map((c) => [c.key, c.minWidth]), 'only the stock says its own, below the common floor').toEqual([['stock', '4.5rem'], ['status', '12rem']]);

    // The table judges its box again when the columns change: a live refresh that keeps the chip must not make it.
    const before = columns();
    await s.show(page([OLD, COFFEE], 2), 3);
    expect(columns()).toBe(before);

    await s.show(page([COFFEE], 1), 4);
    expect(floor(), 'the chip gone, the room goes with it').toBeUndefined();
  });

  it('the switch activates or deactivates the product; a refusal is said in a toast', async () => {
    const s = await setup({}, () => ok(COFFEE));
    await s.show(LIST);
    await s.wrapper.findAllComponents(IonToggle)[0].setValue(false);
    await flush();
    expect(s.body(s.calls('/api/inventory/products/update')[0])).toEqual({ id: 'p1', is_active: false });
    s.net.onApi(api(() => refusal(403, 'permission_denied', 'You do not have permission.')));
    await s.wrapper.findAllComponents(IonToggle)[0].setValue(true);
    await flush();
    expect(toastError).toHaveBeenLastCalledWith('You do not have permission.');
    expect(s.wrapper.find('[data-testid="inventory-products-page-error"]').exists()).toBe(false);
  });

  it('a switch the server refuses goes back to where it was', async () => {
    const s = await setup({}, () => refusal(403, 'permission_denied', 'You do not have permission.'));
    await s.show(LIST);
    const element = () => s.testid('inventory-products-active-p1').element as HTMLElement & { checked?: boolean };
    // What a tap does: the switch flips, then Ionic says so.
    element().checked = false;
    element().dispatchEvent(new CustomEvent('ionChange', { detail: { checked: false } }));
    await flush();
    await flush();
    expect(s.calls('/api/inventory/products/update')).toHaveLength(1);
    expect(toastError).toHaveBeenLastCalledWith('You do not have permission.');
    expect(s.wrapper.find('[data-testid="inventory-products-page-error"]').exists()).toBe(false);
    expect(element().checked).toBe(true);
  });

  it('searches, sorts and filters on the server, from the first page', async () => {
    const s = await setup();
    await s.show(page(LIST.rows, 120));
    await s.testid('inventory-products-page-next').trigger('click');
    await flush();
    s.table().vm.$emit('sortChange', { sort: 'price', dir: 'desc' });
    await flush();
    expect(s.params('inventory.product.list')).toEqual([{ sort: '-price', limit: 50, offset: 0 }]);
    await s.filter({ name: 'caf', price_min: '2,20' });
    expect(s.params('inventory.product.list')).toEqual([{ name: 'caf', price_min: 220, sort: '-price', limit: 50, offset: 0 }]);
  });

  it('filters behind the table funnel, on their columns: name, SKU, price and stock (as typed) and status', async () => {
    const s = await setup();
    await s.show(LIST);
    type Filter = { type: string; key?: string; keys?: string[]; amount?: boolean; maxlength?: number; options?: Array<{ value: string; label: string }> };
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.label, c.filter?.type, c.filter?.keys, c.filter?.amount, c.filter?.maxlength])).toEqual([
      ['Name', 'text', undefined, undefined, 200],
      ['SKU', 'text', undefined, undefined, 64],
      ['Price', 'range', ['price_min', 'price_max'], true, undefined],
      ['Stock', 'range', ['stock_min', 'stock_max'], true, undefined],
      ['Status', 'select', undefined, undefined, undefined],
    ]);
    expect(columns.find((c) => c.key === 'status')?.filter?.options).toEqual([
      { value: 'active', label: 'Yes' },
      { value: 'inactive', label: 'No' },
      { value: 'needs_tax_setup', label: 'Not configured' },
      { value: 'sold_out', label: 'Sold out' },
    ]);
    // No control of its own beside the table: the status lives in the funnel, as in the old table.
    expect(s.testid('inventory-products-status-filter').exists()).toBe(false);
  });

  it('every filter of the funnel reaches the server with its own parameter, from the first page', async () => {
    const s = await setup();
    await s.show(page(LIST.rows, 120));
    await s.testid('inventory-products-page-next').trigger('click');
    await flush();
    await s.filter({ name: 'caf', sku: 'CAF', price_min: '12', price_max: '1.250,50', stock_min: '1,5', stock_max: '10', status: 'needs_tax_setup' });
    expect(s.params('inventory.product.list')).toEqual([
      { name: 'caf', sku: 'CAF', price_min: 1200, price_max: 125050, stock_min: '1.5', stock_max: '10', status: 'needs_tax_setup', sort: 'name', limit: 50, offset: 0 },
    ]);
  });

  it('the funnel panel applies on «Apply» and counts the filtered columns', async () => {
    const s = await setup();
    await s.show(LIST);
    await s.testid('inventory-products-filters-toggle').trigger('click');
    await flush();
    const panel = s.testid('inventory-products-filters-panel');
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="inventory-products-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    // A closed list opens as a popover: no «CANCEL»/«OK» of an alert in English.
    expect((panel.get('[data-testid="inventory-products-filter-status"]').element as HTMLElement & { interface?: string }).interface).toBe('popover');
    set('sku', 'ionInput', 'CAF');
    set('price_min', 'ionInput', '2,20');
    set('status', 'ionChange', 'inactive');
    await flush();
    expect(s.params('inventory.product.list'), 'the panel edits a draft: nothing is asked before «Apply»').toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
    await panel.get('[data-testid="inventory-products-filters-apply"]').trigger('click');
    await flush();
    expect(s.params('inventory.product.list')).toEqual([{ sku: 'CAF', price_min: 220, status: 'inactive', sort: 'name', limit: 50, offset: 0 }]);
    expect(s.testid('inventory-products-filters-count').text()).toBe('3');
  });

  it('an amount or a quantity it cannot read is said under its end, and neither filters nor makes the list look filtered', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.prop('filterErrors')).toEqual({});
    await s.filter({ price_min: 'doce', price_max: '1.250', stock_min: 'x' });
    expect(s.prop('filterErrors')).toEqual({
      price_min: 'This is not an amount. Type a figure, for example 12.50.',
      price_max: `This amount can be read in two ways: “1.250” could be ${formatMoney(125000, 'en', { currency: 'EUR', decimals: 2 })} or ${formatMoney(125, 'en', { currency: 'EUR', decimals: 2 })}. Write the decimals so there is no doubt.`,
      stock_min: 'This is not a quantity. Type a figure with up to three decimals, for example 2.5.',
    });
    expect(s.params('inventory.product.list')).toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No products');
  });

  // WORKBOOK «Productos»: the price ends are read like the price field, so a negative one says it cannot be negative.
  it('a negative price end says it cannot be negative, in both languages, and does not filter', async () => {
    const en = await setup();
    await en.show(page([]));
    await en.filter({ price_min: '-5' });
    const es = await setup({ locale: 'es' });
    await es.show(page([]));
    await es.filter({ price_max: '-5' });
    expect([en.prop('filterErrors'), es.prop('filterErrors'), en.params('inventory.product.list')]).toEqual([
      { price_min: 'This amount cannot be negative.' },
      { price_max: 'Este importe no puede ser negativo.' },
      [{ sort: 'name', limit: 50, offset: 0 }],
    ]);
  });

  it('a filter the server refused (a 422 of the list) is said under it, and the rows stay', async () => {
    const s = await setup();
    await s.show(LIST);
    s.call.push(`event: error\ndata: ${JSON.stringify({ id: subId(s.client, 'inventory.product.list'), error: { code: 'invalid_field', message: 'Invalid', fields: { price_max: 'Too big.' } } })}\n\n`);
    await flush();
    expect(s.prop('filterErrors')).toEqual({ price_max: 'Too big.' });
    expect(s.prop('error')).toBeUndefined();
  });

  it('opened from the till\'s warning (?status=needs_tax_setup) lists only what lacks a tax category', async () => {
    const s = await setup({ path: '/inventory/products?status=needs_tax_setup' });
    expect(s.params('inventory.product.list')).toEqual([{ status: 'needs_tax_setup', sort: 'name', limit: 50, offset: 0 }]);
    // The funnel shows it applied: «Status → Not configured», counted.
    expect(s.prop('filters')).toEqual({ status: 'needs_tax_setup' });
  });

  it('a new ?status= while the page is open applies its filter from the first page', async () => {
    const s = await setup();
    await s.show(page(LIST.rows, 120));
    await s.testid('inventory-products-page-next').trigger('click');
    await flush();
    await s.router.push('/inventory/products?status=needs_tax_setup');
    await flush();
    expect(s.params('inventory.product.list')).toEqual([{ status: 'needs_tax_setup', sort: 'name', limit: 50, offset: 0 }]);
    expect(s.prop('filters')).toEqual({ status: 'needs_tax_setup' });
    await s.router.push('/inventory/products');
    await flush();
    expect(s.params('inventory.product.list')).toEqual([{ sort: 'name', limit: 50, offset: 0 }]);
  });

  it('empty says «No products»; filtered and empty says nothing matches', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No products');
    expect(s.wrapper.findComponent(EmptyState).props('message')).toBe('Add the first one with “New product” or bring yours with “Import”.');
    await s.filter({ sku: 'zzz' });
    await s.onNewStream(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No product matches the search or the filters.');
  });

  it('a failed load says so with Retry; an inactive app says so instead of the table', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'inventory.product.list'), 'inventory.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg inventory.boom');
    const t = await setup();
    t.call.push(errorFrame(subId(t.client, 'inventory.product.list'), 'app_inactive'));
    await flush();
    expect(t.testid('inventory-products-inactive').exists()).toBe(true);
    expect(t.table().exists()).toBe(false);
  });
});

describe('ProductsPage', () => {
  it('formats nothing by hand and has no OutfitKit tag', () => {
    expect(source).not.toMatch(/Intl\.|toLocale|new Date\(/);
    expect(source).not.toMatch(/<ok[-]/);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(LIST);
    const painted = s.prop<Array<{ label: string; exportOnly?: boolean }>>('columns').filter((c) => !c.exportOnly);
    expect(painted.map((c) => c.label)).toEqual(['Nombre', 'SKU', 'Precio', 'Stock', 'Estado']);
    expect(s.prop('searchPlaceholder')).toBe('Buscar producto…');
    expect(s.testid('inventory-products-unconfigured-p3').find('span').text()).toBe('Sin configurar · Falta la categoría fiscal');
    type Column = { key: string; filter?: { options?: Array<{ label: string }> } };
    expect(s.prop<Column[]>('columns').find((c) => c.key === 'status')?.filter?.options?.map((o) => o.label)).toEqual(['Sí', 'No', 'Sin configurar', 'Agotado']);
    expect(s.prop<Array<{ id: string; label: string }>>('actions').filter((a) => ['sold_out', 'back_on_sale'].includes(a.id)).map((a) => a.label)).toEqual([
      'Marcar agotado',
      'Volver a poner a la venta',
    ]);
    await s.filter({ price_min: 'doce', stock_max: 'x' });
    expect(s.prop('filterErrors')).toEqual({
      price_min: 'Esto no es un importe. Escribe una cifra, por ejemplo 12,50.',
      stock_max: 'Esto no es una cantidad. Escribe una cifra con hasta tres decimales, por ejemplo 2,5.',
    });
  });
});

describe('ProductsPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });

  it('a business in Poland reads its prices in zlotys (flow business-currency)', async () => {
    const s = await setup({ business: business(POLISH) });
    await s.show(LIST);
    expect(s.rows()[0].text()).toContain(formatMoney(220, 'en', { currency: 'PLN', decimals: 2 }));
    expect(s.rows()[0].text()).not.toContain('€');
  });
});

describe('ProductsPage: «Price» is read as every amount of the Hub', () => {
  itReadsAmountFiltersAsTheHub({
    ends: ['price_min', 'price_max'],
    params: ['price_min', 'price_max'],
    async open(money) {
      const s = await setup({ business: business({ currency: money.currency, currency_decimals: money.decimals }) });
      await s.show(page([]));
      return { filter: s.filter, query: () => s.params('inventory.product.list').at(-1) as Record<string, unknown>, says: () => s.prop('filterErrors') };
    },
  });
});
