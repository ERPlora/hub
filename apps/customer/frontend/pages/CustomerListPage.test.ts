// Customers → Customers (WORKBOOK «Pantallas · Clientes»; CUSTOMER-F01, F02, F07, F08, F09): the four
// figures, then the live `customer.customer.list` in a server-side DataTable — Name, Email, Phone,
// Stage, Spent —, search on the server (name, phone, email, tax id, company), filters behind the table's
// funnel, sort by any column but Email and Phone,
// 50 a page; «Add» and «Import» to whoever manages cards, «Download» to whoever exports;
// a row opens the card; «Delete» on a row (owner, admin) asks first. Every state of the screen.
import { EmptyState, InlineFeedback } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, listQueryOf, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { EMPTY, LIST, PAGE, setup } from '../__tests__/customer-list';
import { business, BYE, errorFrame, flush, subId } from '../__tests__/mount-customer';
import CustomerStats from '../components/CustomerStats.vue';
import source from './CustomerListPage.vue?raw';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { itReadsAmountFiltersAsTheHub } from '../../../../base/frontend/__tests__/amount-filter';
import { layOutPhone } from '../../../../frontend/testing/table-box';

afterEach(() => {
  document.body.innerHTML = '';
});

describe('CustomerListPage: the screen', () => {
  it.each([390, 375, 360])('on a phone %i px wide, the name and what it spent; the rest waits under the row', async (windowPx) => {
    layOutPhone(windowPx);
    const s = await setup();
    await s.result(s.call, 'base.business.get', business());
    await s.show(PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Spent']);
    expect(await openRow(s.wrapper, 'c1')).toEqual({ Email: 'c1@x.es', Phone: '+34 600 111 222', Stage: 'Active' });
  });

  it('is «Customers» with the four section tabs', async () => {
    const s = await setup();
    const page = s.wrapper.findComponent(AppPage);
    expect(page.props('title')).toBe('Customers');
    expect((page.props('tabs') as { id: string; to: string }[]).map((t) => [t.id, t.to])).toEqual([
      ['customers', '/customer/customers'],
      ['groups', '/customer/groups'],
      ['tags', '/customer/tags'],
      ['fields', '/customer/fields'],
    ]);
    expect(page.props('tabsLabel')).toBe('Customer sections');
  });

  it('shows the four figures above the table', async () => {
    const s = await setup();
    await s.show(PAGE);
    const stats = s.wrapper.findComponent(CustomerStats);
    expect(stats.exists()).toBe(true);
    expect(stats.element.compareDocumentPosition(s.table().element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('follows customer.customer.list: 50 by name from the first, the spinner until the first result', async () => {
    const s = await setup();
    expect(s.params(LIST)).toEqual([{ sort: 'name', descending: false, limit: 50, offset: 0 }]);
    expect(s.testid('customer-list-loading').exists()).toBe(true);
    await s.show(PAGE);
    expect(s.table().props()).toMatchObject({
      serverSide: true,
      searchable: true,
      rowClickable: true,
      testid: 'customer-list',
      pageSize: 50,
      total: 2,
      sort: 'name',
      sortDir: 'asc',
    });
  });

  it('paints Name, Email, Phone, Stage and Spent (money), sortable on the server but Email and Phone', async () => {
    const s = await setup();
    await s.result(s.call, 'base.business.get', business());
    await s.show(PAGE);
    const columns = s.prop<{ key: string; label: string; sortable?: boolean }[]>('columns');
    expect(columns.map((c) => [c.key, c.label, c.sortable])).toEqual([
      ['name', 'Name', true],
      ['email', 'Email', undefined],
      ['phone', 'Phone', undefined],
      ['lifecycle_stage', 'Stage', true],
      ['total_spent', 'Spent', true],
    ]);
    expect(s.rows().map((r) => r.attributes('data-id'))).toEqual(['c1', 'c2']);
    // The name is the table's own text: one line, cut with «…» when long, whole in its title.
    const name = s.rows()[0].find('th .data-table__text');
    expect([name.text(), name.attributes('title')]).toEqual(['Ana García', 'Ana García']);
    expect(s.wrapper.findAll('[data-testid="customer-list-stage"]').map((c) => c.text())).toEqual(['Active', 'VIP']);
    expect(s.wrapper.findAll('[data-testid="customer-list-phone"]').map((c) => c.text())).toEqual(['+34 600 111 222', '+34 600 111 222']);
    expect(s.wrapper.findAll('[data-testid="customer-list-spent"]').map((c) => c.text())).toEqual([
      '€45.50',
      '€45.50',
    ]);
  });

  it('a header click sorts on the server, from the first page', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.table().vm.$emit('sortChange', { sort: 'total_spent', dir: 'desc' });
    await flush();
    expect(s.params(LIST)).toEqual([{ sort: 'total_spent', descending: true, limit: 50, offset: 0 }]);
  });

  it('searches on the server with the trimmed text (a phone however it is typed)', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect((s.testid('customer-list-search').element as HTMLElement & { placeholder?: string }).placeholder).toBe(
      'Search name or phone…',
    );
    await s.search(' 600 111 222 ');
    expect(s.params(LIST)).toEqual([{ search: '600 111 222', sort: 'name', descending: false, limit: 50, offset: 0 }]);
    await s.showOnNewStream(EMPTY);
    const empty = s.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message')]).toEqual(['No results', 'No customer matches your search or filters.']);
  });

  it('filters behind the table funnel: stage and spent (euros, as typed) on their columns, then source and active', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.testid('customer-list-filters-toggle').exists()).toBe(true);
    type Filter = { type: string; key?: string; keys?: string[]; amount?: boolean; label?: string; options?: Array<{ value: string; label: string }> };
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.filter((c) => c.filter).map((c) => [c.label, c.filter?.key ?? c.key, c.filter?.type, c.filter?.keys, c.filter?.amount])).toEqual([
      ['Stage', 'lifecycle_stage', 'select', undefined, undefined],
      ['Spent', 'total_spent', 'range', ['spent_from', 'spent_to'], true],
    ]);
    expect(columns.find((c) => c.key === 'lifecycle_stage')?.filter?.options?.map((o) => o.label)).toEqual([
      'Lead',
      'Prospect',
      '1st purchase',
      'Active',
      'At risk',
      'Dormant',
      'Churned',
      'VIP',
    ]);
    const fields = s.prop<Filter[]>('filterFields');
    expect(fields.map((f) => [f.key, f.label, f.type])).toEqual([
      ['source', 'Source', 'select'],
      ['is_active', 'Active', 'select'],
    ]);
    expect(fields[0].options?.map((o) => o.value)).toEqual(['walk_in', 'phone', 'whatsapp', 'email', 'website', 'social', 'referral', 'import', 'other']);
    expect(fields[1].options).toEqual([
      { value: 'true', label: 'Active' },
      { value: 'false', label: 'Not active' },
    ]);
  });

  it('the funnel panel applies on «Apply», reads «1.000,50» with its thousands and counts the filters in use', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.testid('customer-list-filters-toggle').trigger('click');
    await flush();
    const panel = s.testid('customer-list-filters-panel');
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="customer-list-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    set('lifecycle_stage', 'ionChange', 'vip');
    set('spent_from', 'ionInput', '1.000,50');
    set('is_active', 'ionChange', 'false');
    await flush();
    expect(s.params(LIST), 'the panel edits a draft: nothing is asked before «Apply»').toEqual([{ sort: 'name', descending: false, limit: 50, offset: 0 }]);
    await panel.get('[data-testid="customer-list-filters-apply"]').trigger('click');
    await flush();
    expect(s.params(LIST)).toEqual([
      { lifecycle_stage: 'vip', is_active: false, spent_min: 100050, sort: 'name', descending: false, limit: 50, offset: 0 },
    ]);
    expect(s.testid('customer-list-filters-count').text()).toBe('3');
  });

  it('filters by stage, source, active and spent (euros → cents), from the first page', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 200 });
    s.table().vm.$emit('pageChange', 2);
    await flush();
    await s.filter({ lifecycle_stage: 'vip', source: 'import', spent_from: '10', spent_to: '10,5' });
    expect(s.params(LIST)).toEqual([
      { lifecycle_stage: 'vip', source: 'import', spent_min: 1000, spent_max: 1050, sort: 'name', descending: false, limit: 50, offset: 0 },
    ]);
  });

  it('hands its table the customers with the search, the filters and the order in use, for «Download» and «Analyze»', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.search('ana');
    await s.filter({ is_active: 'true', spent_to: '20' });
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'customer.customer.list',
      params: { search: 'ana', is_active: true, spent_max: 2000, sort: 'name', descending: false },
    });
  });

  it('on a phone, «Load more» grows the list without any query asking for more than 100 rows', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 400 });
    for (let i = 0; i < 4; i++) s.table().vm.$emit('loadMore');
    await flush();
    const params = s.params(LIST) as { limit: number; offset: number }[];
    expect(params.map((p) => [p.offset, p.limit]).sort((a, b) => a[0] - b[0])).toEqual([
      [0, 100],
      [100, 100],
      [200, 50],
    ]);
  });

  it('an amount it cannot read is said under its field, and neither filters nor makes the list look filtered', async () => {
    const s = await setup();
    await s.result(s.call, 'base.business.get', business());
    await s.show(PAGE);
    expect(s.prop('filterErrors')).toEqual({});
    await s.filter({ spent_from: 'mil' });
    expect(s.prop('filterErrors')).toEqual({ spent_from: 'This is not an amount. Type a figure, for example 12.50.' });
    expect(s.params(LIST)).toEqual([{ sort: 'name', descending: false, limit: 50, offset: 0 }]);
    await s.show(EMPTY, 2);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No customers.');
  });

  it('a row opens the customer\'s card', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.rows()[1].trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/customer/customers/c2');
  });

  it('with no customers yet invites to add or import them', async () => {
    const s = await setup();
    await s.show(EMPTY);
    const empty = s.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message'), empty.props('icon')]).toEqual([
      'No customers.',
      'Add the first one with “Add” or bring yours with “Import”.',
      'people-outline',
    ]);
  });

  it('on an error the table says so with the server message and Retry', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, LIST), 'boom'));
    await flush();
    expect(s.prop('error')).toBe('msg boom');
    expect(s.wrapper.get('[data-role="load-error"]').text()).toContain('The customers could not be loaded');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.testid('customer-list-retry').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('when the app is not active says so, without the table', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, LIST), 'app_inactive'));
    await flush();
    const banner = s.wrapper.findAllComponents(InlineFeedback).find((b) => b.attributes('data-testid') === 'customer-list-inactive')!;
    expect(banner.props('heading')).toBe('This app is not active in this business');
    expect(s.table().exists()).toBe(false);
  });

  it('while the stream reconnects keeps the rows and shows «Reconnecting…»', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.call.push(BYE);
    await flush();
    expect(s.testid('customer-list-reconnecting').text()).toBe('Reconnecting…');
    expect(s.rows()).toHaveLength(2);
  });

  it('without the connection, a search not read yet says it loads, never «No results» nor the rows before (hub#5461)', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.call.push(BYE);
    await flush();
    await s.search('ana');
    expect(s.testid('customer-list-reconnecting').exists()).toBe(true);
    expect(s.prop('loading')).toBe(true);
    expect(s.wrapper.findComponent(EmptyState).exists()).toBe(false);
    expect(s.rows()).toHaveLength(0);

    await s.clock.advance(3000);
    await s.result(s.net.lastStream(), LIST, EMPTY);
    expect(s.prop('loading')).toBe(false);
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });
});

describe('CustomerListPage: language and markup', () => {
  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(PAGE);
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Clientes');
    expect(s.prop<{ label: string }[]>('columns').map((c) => c.label)).toEqual(['Nombre', 'Email', 'Teléfono', 'Etapa', 'Gastado']);
    expect([s.testid('customer-list-add').text(), s.testid('customer-list-add').attributes('title'), s.testid('customer-list-add').element.shadowRoot?.querySelector('button')?.getAttribute('aria-label')]).toEqual(['', 'Añadir', 'Añadir']);
    expect(s.wrapper.get('[data-testid="customer-list-stage"]').text()).toBe('Activo');
    const fields = s.prop<Array<{ label: string; options?: Array<{ label: string }> }>>('filterFields');
    expect(fields.map((f) => f.label)).toEqual(['Origen', 'Activo']);
    expect(fields[1].options?.map((o) => o.label)).toEqual(['Activos', 'No activos']);
    await s.result(s.call, 'base.business.get', business());
    await s.filter({ spent_to: 'mil' });
    expect(s.prop('filterErrors')).toEqual({ spent_to: 'Esto no es un importe. Escribe una cifra, por ejemplo 12,50.' });
  });

  it('has no OutfitKit tag and formats nothing by hand', () => {
    expect(source).not.toMatch(/<ok[-]/);
    expect(source).not.toMatch(/Intl\.|toLocale|toFixed|new Date\(/);
  });
});

describe('CustomerListPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('CustomerListPage: «Spent» is read as every amount of the Hub', () => {
  itReadsAmountFiltersAsTheHub({
    ends: ['spent_from', 'spent_to'],
    params: ['spent_min', 'spent_max'],
    async open(money) {
      const s = await setup();
      await s.result(s.call, 'base.business.get', business({ currency: money.currency, currency_decimals: money.decimals }));
      await s.show(PAGE);
      return { filter: s.filter, query: () => s.params(LIST).at(-1) as Record<string, unknown>, says: () => s.prop('filterErrors') };
    },
  });
});
