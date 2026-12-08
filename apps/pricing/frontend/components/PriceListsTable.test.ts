// The «Price lists» table of Price Lists (PRICING-F01 to F05): the live `pricing.price_list.list` in a
// server-side DataTable — Name (with «General»), Code, Currency, Customer group, Tax, Validity, Prices and
// Status —, «Search code or name…», column filters, 50 a page by name. A row and its «Open» open the list;
// whoever manages gets «+», Edit, Make general, Deactivate and Activate, each where it applies.
import { EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';

import type { Business } from '../../../../base/frontend/operations/business';
import { business, POLISH, priceList } from '../__tests__/fixtures';
import { EMPLOYEE, flush, mountPricing, type MountOptions, page } from '../__tests__/mount-pricing';
import { itDownloadsTheStatusInWords, itKeepsDeleteInTheRowMenu, itRetriesAFailedLoad, itStartsOnTheActiveOnes, tableOf } from '../__tests__/table-checks';
import ListConfirm from './ListConfirm.vue';
import PriceListFormModal from './PriceListFormModal.vue';
import PriceListsTable from './PriceListsTable.vue';
import { layOutPhone, layOutTables } from '../../../../frontend/testing/table-box';

const OP = 'pricing.price_list.list';
const GENERAL = priceList({ id: 'l0', code: 'GEN', name: 'General', customer_group_id: null, customer_group_name: null, is_default: true, item_count: 5 });
const VIP = priceList({ tax_included: true, valid_from: '2026-07-01', valid_until: '2026-08-31' });
const OLD = priceList({ id: 'l2', code: 'OLD', name: 'Old', customer_group_id: null, customer_group_name: null, is_active: false, currency: 'USD', tax_included: false, item_count: 0 });


/** The table live, with the hub's business answered (`null`: it has not answered yet). */
async function setup(options: MountOptions = {}, owner: Business | null = business()) {
  const m = await mountPricing(PriceListsTable, options);
  await m.live();
  if (owner) await m.result('base.business.get', owner);
  return tableOf(m, 'pricing-lists', OP);
}

describe('PriceListsTable', () => {
  it('wears the pricetag on its empty list, as its tab', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('icon')).toBe('pricetag');
  });

  it('follows the price lists by name, 50 from the first', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ status: 'active', sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    await s.show(page([GENERAL, VIP]));
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'pricing-lists', total: 2 });
    expect(s.prop('searchPlaceholder')).toBe('Search code or name…');
    expect(s.prop<{ add: string }>('labels').add).toBe('New price list');
  });

  it('paints Name with «General», Code, Currency, Customer group, Tax, Validity, Prices and Status', async () => {
    const s = await setup();
    await s.show(page([GENERAL, VIP, OLD]));
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Name'],
      ['code', 'Code'],
      ['currency', 'Currency'],
      ['customer_group_name', 'Customer group'],
      ['tax_included', 'Tax'],
      ['validity', 'Validity'],
      ['item_count', 'Prices'],
      ['status', 'Status'],
    ]);
    expect(s.cells(GENERAL.id)).toEqual(['General General', 'GEN', 'EUR', 'Everybody', 'Business default', 'Always', '5', 'Active']);
    expect(s.cells(VIP.id).slice(0, 6)).toEqual([VIP.name, VIP.code, 'EUR', 'VIP', 'Tax included', 'Jul 1, 2026 – Aug 31, 2026']);
    expect(s.cells(OLD.id).slice(2)).toEqual(['USD', '—', 'Tax excluded', 'Always', '0', 'Inactive']);
  });

  it('on a phone keeps the name and the customer group; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup({ session: EMPLOYEE });
    await s.show(page([VIP]));
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Customer group']);
    expect(await openRow(s.wrapper, VIP.id)).toEqual({
      Code: VIP.code,
      Currency: 'EUR',
      Tax: 'Tax included',
      Validity: 'Jul 1, 2026 – Aug 31, 2026',
      Prices: String(VIP.item_count),
      Status: 'Active',
    });
    layOutTables(560);
    const wider = await setup({ session: EMPLOYEE });
    await wider.show(page([VIP]));
    expect(columnHeaders(wider.wrapper)).toEqual(['Name', 'Customer group', 'Validity', 'Status']);
  });

  it('a list whose group was deleted in Customers says so, and offers no «Make general» until it is edited', async () => {
    const s = await setup();
    const orphan = priceList({ customer_group_id: 'g9', customer_group_name: null });
    await s.show(page([orphan]));
    expect(s.cells(orphan.id)[3]).toBe('Deleted group');
    expect(s.shownFor(orphan)).toEqual(['open', 'edit', 'deactivate', 'delete']);
  });

  it('filters by column and searches and sorts on the server', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { code: 'vi', currency: 'eu', customer_group_id: 'g1', tax_basis: 'business', status: 'all' });
    s.table().vm.$emit('sortChange', { sort: 'code', dir: 'desc' });
    s.table().vm.$emit('update:search', 'vip');
    await flush();
    expect(s.params(OP)).toEqual([
      { code: 'vi', currency: 'eu', customer_group_id: 'g1', tax_basis: 'business', status: 'all', search: 'vip', sort: 'code', dir: 'desc', limit: 50, offset: 0 },
    ]);
  });

  itStartsOnTheActiveOnes(setup, OP, 'list');

  it('hands its table the query of the list: its filters, search and order, never the page', async () => {
    const s = await setup();
    s.table().vm.$emit('filtersChange', { code: 'vi', tax_basis: 'included', status: 'all' });
    s.table().vm.$emit('sortChange', { sort: 'code', dir: 'desc' });
    s.table().vm.$emit('update:search', ' vip ');
    await flush();
    expect(s.prop('listQuery')).toEqual({
      operation: OP,
      params: { code: 'vi', tax_basis: 'included', status: 'all', search: 'vip', sort: 'code', dir: 'desc' },
    });
  });

  itDownloadsTheStatusInWords(setup);

  it('is titled «Price lists»: what its download and a report opened from it are called', async () => {
    const s = await setup();
    expect(s.prop('title')).toBe('Price lists');
  });

  it('a download writes the Tax in the words of the screen', async () => {
    const s = await setup();
    const tax = s.prop<Array<{ key: string; exportOptions?: unknown }>>('columns').find((c) => c.key === 'tax_included');
    expect(tax?.exportOptions).toEqual([
      { value: 'true', label: 'Tax included' },
      { value: 'false', label: 'Tax excluded' },
    ]);
  });

  it('with only the default filter, an empty answer is «No price lists.», not a search without results', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No price lists.');
    s.table().vm.$emit('filtersChange', { status: 'active' });
    await flush();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No price lists.');
  });

  itRetriesAFailedLoad(setup, OP, 'The price lists could not be loaded.', page([VIP]));
  itKeepsDeleteInTheRowMenu(setup, page([VIP]));

  it('no list at all says «No price lists.»', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No price lists.');
  });

  it('in Poland a zloty list can be made general and a euro one not; until the business answers, none', async () => {
    const s = await setup({}, business(POLISH));
    await s.show(page([GENERAL]));
    expect(s.shownFor(priceList({ customer_group_id: null, currency: 'PLN' }))).toEqual(['open', 'edit', 'makeDefault', 'deactivate', 'delete']);
    expect(s.shownFor(priceList({ customer_group_id: null, currency: 'EUR' }))).toEqual(['open', 'edit', 'deactivate', 'delete']);
    const before = await setup({}, null);
    await before.show(page([GENERAL]));
    expect(before.shownFor(priceList({ customer_group_id: null, currency: 'EUR' }))).toEqual(['open', 'edit', 'deactivate', 'delete']);
  });

  it('an inactive list in the business’s currency is not offered «Make general» (PRICING-F04)', async () => {
    const s = await setup({}, business(POLISH));
    await s.show(page([GENERAL]));
    expect(s.shownFor(priceList({ customer_group_id: null, currency: 'PLN', is_active: false }))).toEqual(['open', 'edit', 'activate', 'delete']);
  });

  it('offers each action where it applies, and opens a list by its row or «Open»', async () => {
    const s = await setup();
    await s.show(page([GENERAL, VIP, OLD]));
    expect(s.shownFor(GENERAL)).toEqual(['open', 'edit']);
    expect(s.shownFor(priceList({ customer_group_id: null }))).toEqual(['open', 'edit', 'makeDefault', 'deactivate', 'delete']);
    expect(s.shownFor(VIP)).toEqual(['open', 'edit', 'deactivate', 'delete']);
    expect(s.shownFor(OLD)).toEqual(['open', 'edit', 'activate', 'delete']);
    // A list in another currency cannot be the general one (the till sells in the business's, here euros).
    expect(s.shownFor(priceList({ customer_group_id: null, currency: 'USD' }))).toEqual(['open', 'edit', 'deactivate', 'delete']);
    s.table().vm.$emit('rowClick', VIP);
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/pricing/lists/l1');
    s.table().vm.$emit('action', { actionId: 'open', row: GENERAL });
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/pricing/lists/l0');
  });

  it('«+» and Edit open the form; Make general, Deactivate and Delete ask first; Activate runs at once', async () => {
    const s = await setup();
    await s.show(page([GENERAL, VIP, OLD]));
    s.table().vm.$emit('add');
    await flush();
    expect(s.wrapper.findComponent(PriceListFormModal).props()).toMatchObject({ open: true, priceList: null });
    s.table().vm.$emit('action', { actionId: 'edit', row: VIP });
    await flush();
    expect(s.wrapper.findComponent(PriceListFormModal).props('priceList')).toEqual(VIP);
    s.table().vm.$emit('action', { actionId: 'deactivate', row: VIP });
    await flush();
    expect(s.wrapper.findComponent(ListConfirm).props()).toMatchObject({ action: 'deactivate', list: VIP });
    s.table().vm.$emit('action', { actionId: 'delete', row: OLD });
    await flush();
    expect(s.wrapper.findComponent(ListConfirm).props()).toMatchObject({ action: 'delete', list: OLD });
    s.answer(200, { ...OLD, is_active: true });
    s.table().vm.$emit('action', { actionId: 'activate', row: OLD });
    await flush();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/pricing/price_lists/activate', query: {}, body: { id: 'l2' } }]);
  });

  it('an employee reads the lists and only opens them', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(page([VIP]));
    expect(s.prop('addable')).toBe(false);
    expect(s.shownFor(VIP)).toEqual(['open']);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page([GENERAL]));
    expect(s.cells(GENERAL.id).slice(3)).toEqual(['Todos', 'Según el negocio', 'Siempre', '5', 'Activa']);
    expect(s.prop('searchPlaceholder')).toBe('Buscar código o nombre…');
  });
});
