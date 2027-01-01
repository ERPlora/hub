// Menus (WORKBOOK «Pantallas · Menús»; COMBO-F01 to F04): the live `combo.combo.list` — Name, Closed
// price, How it is sold, On sale and Order —, «Search a menu…», filters by name, how it is sold and on
// sale, by order then name, 50 a page. With the right to manage: «+», and per row «Edit details» and
// «Withdraw» (after its confirmation). Tapping a row opens the menu's builder.
import { ConfirmDialog, DataTable, type DataTableColumn, EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { business, EMPLOYEE, errorFrame, flush, JAPANESE, type MountOptions, mountCombo, page, POLISH } from '../__tests__/mount-combo';
import MenuFormModal from '../components/MenuFormModal.vue';
import type { ComboOut } from '../../../../frontend/generated/operation-types/combo';
import MenusPage from './MenusPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'combo.combo.list';

const menu = (fields: Partial<ComboOut> = {}): ComboOut => ({
  id: 'm1',
  name: 'Menu of the day',
  kitchen_name: '',
  price: 1350,
  supply_kind: 'service',
  tax_category_key: 'restaurant.food',
  tax_category_name: 'Restaurant — food',
  sort_order: 1,
  is_active: true,
  is_published: false,
  group_count: 3,
  image: '',
  image_url: '',
  created_at: '2026-10-15T10:00:00Z',
  updated_at: '2026-10-15T10:00:00Z',
  ...fields,
});
const ROWS = [menu(), menu({ id: 'm2', name: 'Sandwich pack', price: 600, supply_kind: 'goods', is_active: false, sort_order: 2 })];

async function setup(options: MountOptions = {}) {
  const m = await mountCombo(MenusPage, { path: '/combo/menus', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="combo-menus-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  const actions = () => prop<Array<{ id: string }>>('actions').map((a) => a.id);
  return { ...m, table, prop, rows, cells, actions, list: () => m.params(OP), show: (data: unknown) => m.result(OP, data) };
}

describe('MenusPage', () => {
  it('follows the menus by their order, with the old columns', async () => {
    const s = await setup();
    expect(s.list()).toEqual([{ sort: 'sort_order', dir: 'asc', limit: 50, offset: 0 }]);
    await s.show(page(ROWS));
    expect(s.prop('searchPlaceholder')).toBe('Search a menu…');
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Name'],
      ['price', 'Closed price'],
      ['supply_kind', 'How it is sold'],
      ['is_active', 'On sale'],
      ['sort_order', 'Order'],
    ]);
    expect(s.cells(0)[0]).toBe('Menu of the day');
    expect(s.cells(0).slice(1)).toEqual(['€13.50', 'Eat in', 'Yes', '1']);
    expect(s.cells(1).slice(1, 4)).toEqual(['€6.00', 'Take away', 'No']);
  });

  it('the name names each menu, also for its actions', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.wrapper.find('[aria-label="Edit details: Sandwich pack"]').exists()).toBe(true);
  });

  // COMBO-F14: the list shows each menu's photo in its row, or the menus' icon without one.
  it('each row shows the menu’s photo thumbnail before its name, in the name’s own cell, or the menus’ icon', async () => {
    const s = await setup();
    const url = '/p/catalog/hospitality/menu_dia.webp';
    const daily = menu({ image: 'catalog:hospitality/menu_dia', image_url: url });
    const pack = menu({ id: 'm2', name: 'Sandwich pack', image_url: '' });
    await s.show(page([daily, pack]));
    const name = s.prop<Array<DataTableColumn<ComboOut>>>('columns')[0];
    expect([name.identity?.image?.(daily), name.identity?.image?.(pack), name.identity?.icon?.(pack)]).toEqual([url, '', 'ion:layers-outline']);
    expect(columnHeaders(s.wrapper)[0]).toBe('Name');
    const [withPhoto, withoutPhoto] = s.rows().map((row) => row.get(':scope > th'));
    expect(withPhoto.findAll('img').map((img) => img.attributes('src'))).toEqual([url]);
    expect([withPhoto.text(), withoutPhoto.text()]).toEqual(['Menu of the day', 'Sandwich pack']);
    expect(withoutPhoto.find('img').exists()).toBe(false);
  });

  it('a business in Poland reads the closed prices in złoty, and in yen without decimals', async () => {
    const s = await setup({ business: business(POLISH), locale: 'es' });
    await s.show(page(ROWS));
    expect(s.cells(0)[1]).toBe('13,50 zł');
    expect(s.cells(1)[1]).toBe('6,00 zł');
    expect(s.wrapper.text()).not.toContain('€');
    const yen = await setup({ business: business(JAPANESE) });
    await yen.show(page(ROWS));
    expect(yen.cells(0)[1]).toBe('¥1,350');
  });

  it('until the business answers a closed price is a dash, never a euro', async () => {
    const s = await setup({ business: null });
    await s.show(page(ROWS));
    expect(s.cells(0)[1]).toBe('—');
    expect(s.wrapper.text()).not.toContain('€');
    await s.result('base.business.get', business(POLISH));
    expect(s.cells(0)[1]).toBe('zł 13.50');
  });

  it('searches at most the 120 characters the server takes', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', 'x'.repeat(250));
    await flush();
    expect(s.list()).toEqual([expect.objectContaining({ search: 'x'.repeat(120) })]);
  });

  it('none at all says how to start; the filters narrow it on the server', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No menus yet. Create the first one with the + button.');
    s.table().vm.$emit('filtersChange', { name: 'day', supply_kind: 'goods', is_active: 'false' });
    await flush();
    expect(s.list()).toEqual([{ name: 'day', supply_kind: 'goods', is_active: false, sort: 'sort_order', dir: 'asc', limit: 50, offset: 0 }]);
  });

  it('while the menus are on their way the table says it is loading, never «0 records» nor «No menus»', async () => {
    const s = await setup();
    expect(s.prop('loading')).toBe(true);
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(false);
    await s.show(page(ROWS));
    expect(s.prop('loading')).toBe(false);
  });

  it('a list that cannot be read says so with «Retry», never that there are no menus', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'internal_error'));
    await flush();
    expect(s.prop('error')).toBe('The menus could not be loaded.');
    expect(s.prop('loading')).toBe(false);
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(false);
    const asked = s.list().length;
    s.table().vm.$emit('retry');
    await flush();
    await s.reopen();
    expect(s.list().length).toBeGreaterThanOrEqual(asked);
    await s.show(page(ROWS));
    expect(s.prop('error')).toBeUndefined();
    expect(s.rows()).toHaveLength(2);
  });

  it('tapping a row opens its builder', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/combo/menus/m2');
  });

  it('«+» and «Edit details» open the menu form', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect([s.prop('addable'), s.actions()]).toEqual([true, ['edit', 'delete']]);
    s.table().vm.$emit('add');
    await flush();
    expect([s.wrapper.findComponent(MenuFormModal).props('open'), s.wrapper.findComponent(MenuFormModal).props('combo')]).toEqual([true, null]);
    s.table().vm.$emit('action', { actionId: 'edit', row: ROWS[0] });
    await flush();
    expect(s.wrapper.findComponent(MenuFormModal).props('combo')).toEqual(ROWS[0]);
  });

  it('withdraws after its confirmation', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.table().vm.$emit('action', { actionId: 'delete', row: ROWS[0] });
    await flush();
    const dialog = s.wrapper.findComponent(ConfirmDialog);
    expect([dialog.props('title'), dialog.props('message'), dialog.props('confirmLabel')]).toEqual([
      'Withdraw this menu?',
      '“Menu of the day” stops being on sale, together with its courses and choices. Receipts already issued keep reading it.',
      'Withdraw',
    ]);
    s.answer(200, { id: 'm1' });
    dialog.vm.$emit('confirm');
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/combo/combos/delete', query: {}, body: { id: 'm1' } }]);
  });

  it('an employee only looks, and still opens a menu', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(page(ROWS));
    expect([s.prop('addable'), s.actions(), s.prop('rowClickable')]).toEqual([false, [], true]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.prop('searchPlaceholder')).toBe('Buscar un menú…');
    expect(s.cells(1).slice(2, 4)).toEqual(['Para llevar', 'No']);
    expect(s.cells(0)[3]).toBe('Sí');
  });
});

describe('MenusPage: a narrower list', () => {
  afterEach(() => vi.restoreAllMocks());

  it('gives up the order first, then how it is sold; the closed price and whether it is on sale stay beside the name', async () => {
    layOutTables(600);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Closed price', 'On sale']);
    expect(await openRow(s.wrapper, 'm1')).toEqual({ 'How it is sold': 'Eat in', Order: '1' });
  });

  it('narrower still, whether it is on sale waits under the row too; the closed price stays', async () => {
    layOutTables(440);
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Closed price']);
    expect(await openRow(s.wrapper, 'm1')).toEqual({ 'How it is sold': 'Eat in', 'On sale': 'Yes', Order: '1' });
  });

  it('on a tablet every column fits, with room for each header whole', async () => {
    layOutTables(786);
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Nombre', 'Precio cerrado', 'Cómo se vende', 'A la venta', 'Orden']);
    // «PRECIO CERRADO» and «CÓMO SE VENDE», with the sort arrow, need 141 px and 134 px.
    const widths = s.prop<Array<{ key: string; minWidth?: string }>>('columns').map((c) => [c.key, c.minWidth]);
    expect(widths.slice(1, 3)).toEqual([
      ['price', '9rem'],
      ['supply_kind', '8.5rem'],
    ]);
  });
});

describe('MenusPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});
