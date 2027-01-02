// A price list's detail (WORKBOOK «Pantallas · Tarifa (detalle)»; PRICING-F03 to F08 and F16): the live list —
// Code with «General», Customer group, Currency, Tax, Validity and Status, with Edit, Make general,
// Deactivate / Activate and Delete for whoever manages — and its «Prices» in a server-side DataTable: Item, Type,
// SKU, From (with its unit), Price and Catalog price, «Search product or service…», 50 a page by item.
// «+» adds a price, a row is edited or removed (asking first). A list that does not exist says so.
import { DataTable, EmptyState } from '@erplora/ui/components';
import { AppPage, toastError, toastSuccess } from '@erplora/ui/shell';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { browserAt } from '../../../../base/frontend/__tests__/browser-history';
import type { BusinessOut } from '../../../../frontend/generated/operation-types/base';
import { business, POLISH, priceItem, priceList } from '../__tests__/fixtures';
import { click, EMPLOYEE, errorFrame, flush, mountPricing, type MountOptions, page, settle } from '../__tests__/mount-pricing';
import ListConfirm from '../components/ListConfirm.vue';
import PriceItemFormModal from '../components/PriceItemFormModal.vue';
import PriceListFormModal from '../components/PriceListFormModal.vue';
import ListDetailPage from './ListDetailPage.vue';
import { raceRemoval } from '../../../../base/frontend/__tests__/removal-race';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const LIST = 'pricing.price_list.get';
const ITEMS = 'pricing.price_item.list';
const VIP = priceList({ tax_included: true, valid_from: '2026-07-01', validity: 'From Jul 1, 2026' });
const SHAMPOO = priceItem();
const BULK = priceItem({ id: 'i2', min_quantity: '10.000', price: 1000 });
const HAIRCUT = priceItem({ id: 'i3', kind: 'service', product_id: null, service_id: 's1', name: 'Haircut', sku: null, unit: null, price_quantity: null, pricing_unit: null, base_price: null, price: 1500 });

/** The page live, with the hub's business answered (`null`: it has not answered yet). */
async function setup(options: MountOptions = {}, owner: BusinessOut | null = business()) {
  const m = await mountPricing(ListDetailPage, { path: '/pricing/lists/l1', props: { id: 'l1' }, ...options });
  await m.live();
  if (owner) await m.result('base.business.get', owner);
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="pricing-items-row"]');
  /** A price's cells in the table, by its id. */
  const cells = (id: string) => rowCells(m.wrapper, id);
  const summary = () => m.find('pricing-detail-summary').findAll('dd').map((d) => d.text().trim());
  return { ...m, table, prop, rows, cells, summary };
}

describe('ListDetailPage', () => {
  it('follows the list and its prices by item, 50 from the first', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([{ id: 'l1' }]);
    expect(s.params(ITEMS)).toEqual([{ price_list_id: 'l1', sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    await s.result(LIST, VIP);
    expect(s.wrapper.findComponent(AppPage).props()).toMatchObject({ title: 'VIP members', backHref: '/pricing/lists' });
    expect(s.summary()).toEqual(['VIP', 'VIP', 'EUR', 'Tax included', 'From Jul 1, 2026', 'Active']);
  });

  it('paints Item, Type, SKU, From with its unit, Price and Catalog price', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([HAIRCUT, SHAMPOO, BULK]));
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Item'],
      ['kind', 'Type'],
      ['sku', 'SKU'],
      ['min_quantity', 'From'],
      ['price', 'Price'],
      ['base_price', 'Catalog price'],
    ]);
    expect(s.cells(HAIRCUT.id)).toEqual(['Haircut', 'Service', '—', '1', '€15.00', '—']);
    expect(s.cells(BULK.id)).toEqual(['Shampoo', 'Product', 'SH-1', '10 ud', '€10.00', '€15.00']);
    expect(s.prop('searchPlaceholder')).toBe('Search product or service…');
  });

  // hub#3632: a product sold by a measure is priced for an amount of it in a list too, and both prices say which.
  it('the price and the catalog price of a product sold by weight say what they are for', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    const prawns = priceItem({ id: 'i4', name: 'Prawns', sku: 'GAM', unit: 'g', price_quantity: '1.000', pricing_unit: 'kg', base_price: 3200, price: 3000 });
    await s.result(ITEMS, page([prawns, HAIRCUT]));
    expect(s.cells(prawns.id).slice(4)).toEqual(['€30.00 / kg', '€32.00 / kg']);
    expect(s.cells(HAIRCUT.id).slice(4)).toEqual(['€15.00', '—']);
  });

  it('on a phone keeps the item, from how many and its price; the type, the SKU and the catalog price wait under the row', async () => {
    layOutPhone();
    const s = await setup({ session: EMPLOYEE });
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([BULK]));
    expect(columnHeaders(s.wrapper)).toEqual(['Item', 'From', 'Price']);
    expect(await openRow(s.wrapper, BULK.id)).toEqual({ Type: 'Product', SKU: 'SH-1', 'Catalog price': '€15.00' });
  });

  it('paints the prices of a list in another currency in that currency', async () => {
    const s = await setup();
    await s.result(LIST, priceList({ currency: 'USD' }));
    await s.result(ITEMS, page([SHAMPOO]));
    expect(s.cells(SHAMPOO.id)[4]).toBe('$12.00');
  });

  it('in Poland a list in zlotys paints its prices and the catalog’s in złoty, never in euros, and can be general', async () => {
    const s = await setup({}, business(POLISH));
    await s.result(LIST, priceList({ customer_group_id: null, customer_group_name: null, currency: 'PLN' }));
    await s.result(ITEMS, page([BULK]));
    expect(s.cells(BULK.id).slice(4)).toEqual(['zł 10.00', 'zł 15.00']);
    expect(s.summary()[2]).toBe('PLN');
    expect(s.wrapper.text()).not.toContain('€');
    expect(s.find('pricing-detail-default').exists()).toBe(true);
  });

  it('a list with a customer group in the business’s currency cannot be made general (PRICING-F04)', async () => {
    const s = await setup({}, business(POLISH));
    await s.result(LIST, priceList({ currency: 'PLN' }));
    expect(s.summary()[1]).toBe('VIP');
    expect(s.find('pricing-detail-default').exists()).toBe(false);
  });

  it('in Poland a list in euros keeps its euros but cannot be made general', async () => {
    const s = await setup({}, business(POLISH));
    await s.result(LIST, priceList({ customer_group_id: null, customer_group_name: null, currency: 'EUR' }));
    await s.result(ITEMS, page([BULK]));
    expect(s.cells(BULK.id).slice(4)).toEqual(['€10.00', 'zł 15.00']);
    expect(s.find('pricing-detail-default').exists()).toBe(false);
  });

  it('until the business answers, the catalog price is a dash and the list cannot be made general', async () => {
    const s = await setup({}, null);
    await s.result(LIST, priceList({ customer_group_id: null, customer_group_name: null }));
    await s.result(ITEMS, page([BULK]));
    expect(s.cells(BULK.id).slice(4)).toEqual(['€10.00', '—']);
    expect(s.find('pricing-detail-default').exists()).toBe(false);
  });

  it('a new price is typed in the list’s currency', async () => {
    const s = await setup({}, business(POLISH));
    await s.result(LIST, priceList({ currency: 'PLN' }));
    expect(s.wrapper.findComponent(PriceItemFormModal).props('currency')).toBe('PLN');
  });

  it('filters by type and searches and sorts on the server', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    s.table().vm.$emit('filtersChange', { kind: 'service' });
    s.table().vm.$emit('sortChange', { sort: 'price', dir: 'desc' });
    s.table().vm.$emit('update:search', 'hair');
    await flush();
    expect(s.params(ITEMS)).toEqual([
      { price_list_id: 'l1', kind: 'service', search: 'hair', sort: 'price', dir: 'desc', limit: 50, offset: 0 },
    ]);
  });

  it('searches at most the 120 characters the server takes', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    s.table().vm.$emit('update:search', 'x'.repeat(250));
    await flush();
    expect(s.params(ITEMS)).toEqual([expect.objectContaining({ search: 'x'.repeat(120) })]);
  });

  it('a deactivated list offers no new price nor Edit, only Remove', async () => {
    const s = await setup();
    await s.result(LIST, priceList({ is_active: false }));
    await s.result(ITEMS, page([SHAMPOO]));
    expect(s.prop('addable')).toBe(false);
    expect(s.prop<Array<{ id: string }>>('actions').map((a) => a.id)).toEqual(['remove']);
    expect(s.prop('rowClickable')).toBe(false);
  });

  it('a refused «Activate» says why in a toast, which leaves the prices where they are', async () => {
    const s = await setup();
    await s.result(LIST, priceList({ is_active: false }));
    await s.result(ITEMS, page([SHAMPOO]));
    s.answer(409, { error: { code: 'pricing.refused', message: 'Its customer group no longer exists.' } });
    await click(s.find('pricing-detail-activate').element);
    await settle();
    expect(toastError).toHaveBeenCalledWith('Its customer group no longer exists.');
    expect(toastSuccess).not.toHaveBeenCalled();
    expect(s.wrapper.find('[data-testid="pricing-detail-action-error"]').exists()).toBe(false);
  });

  it('a list without prices says so', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('This price list has no prices yet.');
    expect(s.wrapper.findComponent(EmptyState).props('icon')).toBe('pricetag');
  });

  it('«+» adds a price, Edit changes one and Remove asks first', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([SHAMPOO]));
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(PriceItemFormModal).props()).toMatchObject({ open: true, priceListId: 'l1', item: null });
    s.table().vm.$emit('action', { actionId: 'edit', row: SHAMPOO });
    await flush();
    expect(s.wrapper.findComponent(PriceItemFormModal).props('item')).toEqual(SHAMPOO);
    s.table().vm.$emit('action', { actionId: 'remove', row: SHAMPOO });
    await settle();
    expect(s.inDoc('pricing-items-remove')?.textContent).toContain('The price of Shampoo from 1 ud will be removed.');
    s.answer(200, { id: 'i1' });
    await click(s.inDoc('pricing-items-remove-submit'));
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/pricing/price_items/remove', query: {}, body: { id: 'i1' } }]);
  });

  it('the list is edited, made general or switched from its detail', async () => {
    const s = await setup();
    const own = priceList({ customer_group_id: null, customer_group_name: null });
    await s.result(LIST, own);
    await click(s.find('pricing-detail-edit').element);
    expect(s.wrapper.findComponent(PriceListFormModal).props()).toMatchObject({ open: true, priceList: own });
    await click(s.find('pricing-detail-default').element);
    expect(s.wrapper.findComponent(ListConfirm).props()).toMatchObject({ action: 'default', list: own });
    await click(s.find('pricing-detail-deactivate').element);
    expect(s.wrapper.findComponent(ListConfirm).props('action')).toBe('deactivate');
    await s.result(LIST, { ...own, is_active: false }, {}, 2);
    expect(s.find('pricing-detail-deactivate').exists()).toBe(false);
    s.answer(200, own);
    await click(s.find('pricing-detail-activate').element);
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/pricing/price_lists/activate', query: {}, body: { id: 'l1' } }]);
    expect(toastSuccess).toHaveBeenCalledExactlyOnceWith(`${own.name}: Active.`, { id: 'row-changed' });
  });

  // On a tablet held upright the three actions in words left the name in the bar «ZZA1…» over «Terra…»: the bar folds
  // them into «⋮», where each is a row with its icon and its words.
  it('Edit is its pencil alone, named by its label; Make general, Deactivate and Activate keep their words beside an icon', async () => {
    const s = await setup();
    const own = priceList({ customer_group_id: null, customer_group_name: null });
    await s.result(LIST, own);
    const edit = s.find('pricing-detail-edit');
    expect([edit.attributes('aria-label'), edit.attributes('title'), edit.text(), edit.find('[slot="icon-only"]').exists()]).toEqual(['Edit', 'Edit', '', true]);
    const worded = (id: string) => [s.find(id).text(), s.find(id).find('[slot="start"]').exists()];
    expect([worded('pricing-detail-default'), worded('pricing-detail-deactivate')]).toEqual([
      ['Make general', true],
      ['Deactivate', true],
    ]);
    await s.result(LIST, { ...own, is_active: false }, {}, 2);
    expect(worded('pricing-detail-activate')).toEqual(['Activate', true]);
  });

  it('a list in another currency cannot be made general', async () => {
    const s = await setup();
    await s.result(LIST, priceList({ customer_group_id: null, customer_group_name: null, currency: 'USD' }));
    expect(s.find('pricing-detail-default').exists()).toBe(false);
  });

  it('the general list cannot be made general again nor deactivated', async () => {
    const s = await setup();
    await s.result(LIST, priceList({ is_default: true, customer_group_id: null, customer_group_name: null, group_label: 'Everybody' }));
    expect(s.summary()[1]).toBe('Everybody');
    expect(s.find('pricing-detail-code').text()).toContain('General');
    expect(['default', 'deactivate', 'delete'].map((id) => s.find(`pricing-detail-${id}`).exists())).toEqual([false, false, false]);
  });

  it('a list, active or not, is deleted from its detail asking first, and the page goes back to Price lists', async () => {
    const s = await setup();
    await s.result(LIST, VIP);
    const button = s.find('pricing-detail-delete');
    // The bin says what it does: its label is its accessible name and its title, with no visible text.
    expect([button.attributes('aria-label'), button.attributes('title'), button.text()]).toEqual(['Delete', 'Delete', '']);
    await s.result(LIST, { ...VIP, is_active: false }, {}, 2);
    await click(s.find('pricing-detail-delete').element);
    expect(s.wrapper.findComponent(ListConfirm).props()).toMatchObject({ action: 'delete', list: { ...VIP, is_active: false } });
    s.wrapper.findComponent(ListConfirm).vm.$emit('deleted');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/pricing/lists');
  });

  it('opened from a search of Price lists, deleted here goes back to Price lists with its search', async () => {
    const lists = '/pricing/lists?search=vip';
    const { router } = await browserAt(lists, '/pricing/lists/l1');
    const s = await setup({ router });
    await s.result(LIST, VIP);
    await click(s.find('pricing-detail-delete').element);
    s.wrapper.findComponent(ListConfirm).vm.$emit('deleted');
    await vi.waitFor(() => expect(router.currentRoute.value.fullPath).toBe(lists));
  });

  /** The list deleted here, with its prices on screen; `first` pushes the live notice that it is gone before the
   *  answer arrives, or after, while the page is on its way back. Whether the page ever said it does not exist. */
  async function deletedHere(first: 'notice' | 'answer') {
    const s = await setup();
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([SHAMPOO]));
    const saidGone = await raceRemoval(first, {
      net: s.net,
      root: s.wrapper.element,
      saysGone: () => s.find('pricing-detail-not-found').exists() || s.prop('error') !== undefined,
      remove: async () => {
        await click(s.find('pricing-detail-delete').element);
        await click(s.inDoc('pricing-list-delete-submit'));
      },
      record: 'l1',
      code: 'pricing.price_list_not_found',
      answer: { id: 'l1', code: 'VIP' },
      settle,
    });
    return { s, saidGone };
  }

  it('deleted here, the live notice that it is gone may arrive before the answer: back to Price lists without saying it does not exist', async () => {
    const { s, saidGone } = await deletedHere('notice');
    expect(s.router.currentRoute.value.path).toBe('/pricing/lists');
    expect(saidGone).toBe(false);
  });

  it('deleted here, the live notice arriving on the way back to Price lists does not say it does not exist either', async () => {
    const { s, saidGone } = await deletedHere('answer');
    expect(s.router.currentRoute.value.path).toBe('/pricing/lists');
    expect(saidGone).toBe(false);
  });

  it('a group deleted in Customers says so', async () => {
    const s = await setup();
    await s.result(LIST, priceList({ customer_group_id: 'g9', customer_group_name: null, group_label: 'Deleted group' }));
    expect(s.summary()[1]).toBe('Deleted group');
  });

  it('a list that does not exist says so, and the way back is the bar’s Back alone', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(LIST), 'pricing.price_list_not_found'));
    await flush();
    expect(s.find('pricing-detail-not-found').text()).toContain('This price list does not exist');
    expect(s.find('pricing-detail-not-found').find('ion-button').exists()).toBe(false);
    expect(s.wrapper.findComponent(DataTable as unknown as Component).exists()).toBe(false);
  });

  it('an employee reads the list and its prices without acting', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([SHAMPOO]));
    expect([s.find('pricing-detail-edit').exists(), s.prop('addable'), s.prop('actions')]).toEqual([false, false, []]);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.result(LIST, VIP);
    await s.result(ITEMS, page([SHAMPOO]));
    expect(s.summary()[3]).toBe('Impuesto incluido');
    expect(s.cells(SHAMPOO.id)[1]).toBe('Producto');
  });
});
