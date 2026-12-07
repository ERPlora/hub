// The list of demo items (DEMO-F01/F05/F06): follows `demo.item.list` live in a server-side
// DataTable — search, page and page size are the server's — with every state of the screen:
// loading, empty, error, app inactive, reconnecting; plus «New item» and a row that opens its detail.
// DEMO-F05 (WORKBOOK «Elementos»): the status filter, the «Updated» column (painted by the shared
// formatter, never by the page) and, for whoever can manage, the live figures above the table.
import { EmptyState, formatDateTime, InlineFeedback } from '@erplora/ui/components';
import { AppPage } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { IonBadge } from '@ionic/vue';
import type { DOMWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { row, setup } from '../__tests__/item-list';
import { BYE, EMPLOYEE, errorFrame, flush, subId } from '../__tests__/mount-demo';
import ItemStats from '../components/ItemStats.vue';
import source from './ItemListPage.vue?raw';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const PAGE = {
  rows: [row('i1', 'Table 4', { status: 'open', lineCount: 2 }), row('i2', 'Terrace', { status: 'done', lineCount: 1 })],
  total: 2,
  limit: 50,
  offset: 0,
};
const EMPTY = { rows: [], total: 0, limit: 50, offset: 0 };

describe('ItemListPage: the live list in a server-side DataTable', () => {
  it('follows demo.item.list, 50 from the first, with the table spinner until the first result', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Demo items');
    expect(s.params()).toEqual([{ limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.testid('demo-items-loading').exists()).toBe(true);
    await s.show(PAGE);
    expect(s.testid('demo-items-loading').exists()).toBe(false);
    expect(s.table().props()).toMatchObject({
      serverSide: true,
      searchable: true,
      rowClickable: true,
      testid: 'demo-items',
      pageSize: 50,
      pageSizeOptions: [10, 25, 50, 100],
      page: 0,
      total: 2,
    });
  });

  it('shows the rows-per-page selector and the column chooser', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.wrapper.find('.data-table__page-size-select').exists()).toBe(true);
    expect(s.testid('demo-items-columns').exists()).toBe(true);
  });

  it('paints a row per item — name, status badge, line count, updated (WORKBOOK order) — hooked as demo-items-row with its id', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ key: string; label: string }>>('columns').map((c) => [c.key, c.label])).toEqual([
      ['name', 'Name'],
      ['status', 'Status'],
      ['line_count', 'Lines'],
      ['updated_at', 'Updated'],
    ]);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Status', 'Lines', 'Updated']);
    expect(s.rows().map((r) => r.attributes('data-id'))).toEqual(['i1', 'i2']);
    expect(s.rows().map((r) => r.get('[data-testid="demo-item-name"]').text())).toEqual(['Table 4', 'Terrace']);
    expect(s.rows().map((r) => r.get('[data-testid="demo-item-lines"]').text())).toEqual(['2 lines', '1 line']);
    const badges = s.wrapper.findAllComponents(IonBadge);
    expect(badges.map((b) => [b.text(), b.props('color')])).toEqual([
      ['Open', 'primary'],
      ['Done', 'success'],
    ]);
    expect(badges.map((b) => b.attributes('data-testid'))).toEqual(['demo-item-status', 'demo-item-status']);
  });

  describe('on a phone', () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it('keeps the name, the status and the lines in the table, and «Updated» under the row', async () => {
      layOutPhone();
      const s = await setup();
      await s.show(PAGE);
      expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Status', 'Lines']);
      expect(await openRow(s.wrapper, 'i1')).toEqual({ Updated: formatDateTime('2026-10-13T10:00:00Z', 'en') });
    });
  });

  it('a row opens the detail of its item', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.rows()[1].trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/demo/items/i2');
  });

  it('pages on the server: the next page and a new page size ask the query again', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    await s.testid('demo-items-page-next').trigger('click');
    await flush();
    expect(s.params()).toEqual([{ limit: 50, offset: 50, sort: 'updated_at', dir: 'desc' }]);
    expect(s.prop('page')).toBe(1);
    await s.showOnNewStream({ ...PAGE, total: 120, offset: 50 });
    s.wrapper.get('.data-table__page-size-select').element.dispatchEvent(new CustomEvent('ionChange', { detail: { value: 25 } }));
    await flush();
    expect(s.params()).toEqual([{ limit: 25, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.table().props()).toMatchObject({ page: 0, pageSize: 25 });
  });

  it('sorts on the server by name, status, lines or when it changed, from the first page; the newest change first to begin with', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    const columns = (s.table().props() as Record<string, unknown>).columns as { key: string; sortable?: boolean }[];
    expect(columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['name', 'status', 'line_count', 'updated_at']);
    expect(s.table().props()).toMatchObject({ sort: 'updated_at', sortDir: 'desc' });
    await s.testid('demo-items-page-next').trigger('click');
    await flush();
    s.table().vm.$emit('sortChange', { sort: 'name', dir: 'asc' });
    await flush();
    expect(s.params()).toEqual([{ sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    expect(s.table().props()).toMatchObject({ sort: 'name', sortDir: 'asc', page: 0 });
  });

  it('a page left empty by deletions elsewhere steps back to the last page that has rows', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    await s.testid('demo-items-page-next').trigger('click');
    await flush();
    await s.showOnNewStream({ rows: [], total: 50, limit: 50, offset: 50 });
    expect(s.params()).toEqual([{ limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
  });

  it('searches on the server: the trimmed text, from the first page; an empty answer says «No results»', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    await s.testid('demo-items-page-next').trigger('click');
    await flush();
    const bar = s.testid('demo-items-search').element as HTMLElement & { value?: string };
    expect(bar.getAttribute('placeholder') ?? (bar as { placeholder?: string }).placeholder).toBe('Search…');
    bar.value = '  terr ';
    bar.dispatchEvent(new CustomEvent('ionInput', { detail: { value: '  terr ' } }));
    await flush();
    expect(s.params()).toEqual([{ search: 'terr', limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.prop('search')).toBe('  terr ');
    await s.showOnNewStream(EMPTY);
    const empty = s.wrapper.findComponent(EmptyState);
    expect(empty.attributes('data-testid')).toBe('demo-items-empty');
    expect([empty.props('heading'), empty.props('message')]).toEqual(['No results', 'No item matches your search or filter.']);
  });

  it('invites a manager to create the first item when there are none', async () => {
    const s = await setup();
    await s.show(EMPTY);
    const empty = s.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message'), empty.props('icon')]).toEqual([
      'No items yet',
      'Create the first one with “New item”.',
      'cube-outline',
    ]);
  });

  it('on an error the table says so with the server message and Retry, which reopens the stream', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'demo.item.list'), 'demo.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg demo.boom');
    const failure = s.wrapper.get('[data-role="load-error"]');
    expect(failure.text()).toContain('The items could not be loaded');
    expect(failure.text()).toContain('msg demo.boom');
    expect(s.testid('demo-items-loading').exists()).toBe(false);
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.testid('demo-items-retry').trigger('click');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('when the app is not active says so, without the table nor Retry (it comes back when the app is activated)', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'demo.item.list'), 'app_inactive'));
    await flush();
    const banner = s.wrapper.findComponent(InlineFeedback);
    expect(banner.attributes('data-testid')).toBe('demo-items-inactive');
    expect([banner.props('tone'), banner.props('heading')]).toEqual(['warning', 'This app is not active in this business']);
    expect(banner.text()).toContain('msg app_inactive');
    expect(s.table().exists()).toBe(false);
    expect(s.testid('demo-items-retry').exists()).toBe(false);
  });

  it('while the stream reconnects keeps the rows and shows a «Reconnecting…» strip', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.testid('demo-items-reconnecting').exists()).toBe(false);
    s.call.push(BYE);
    await flush();
    const strip = s.wrapper.findComponent(InlineFeedback);
    expect(strip.attributes('data-testid')).toBe('demo-items-reconnecting');
    expect([strip.props('tone'), strip.text()]).toEqual(['warning', 'Reconnecting…']);
    expect(s.rows()).toHaveLength(2);
  });

  it('«New item» in the toolbar opens the create page', async () => {
    const s = await setup();
    await s.show(PAGE);
    const add = s.testid('demo-items-add');
    expect([add.text(), add.attributes('title'), add.attributes('aria-label')]).toEqual(['', 'New item', 'New item']);
    await add.trigger('click');
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/demo/items/new');
  });

  it('does not offer «New item» to whoever cannot manage, nor invites them to create (DEMO-F06)', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(EMPTY);
    expect(s.testid('demo-items-add').exists()).toBe(false);
    expect(s.wrapper.findComponent(EmptyState).props('message')).toBeUndefined();
  });

  it('has no OutfitKit tag left in any state', () => {
    expect(source).not.toMatch(/<ok[-]/);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    expect(s.wrapper.findComponent(AppPage).props('title')).toBe('Elementos');
    await s.show({ ...PAGE, rows: [row('i3', 'Barra', { status: 'open', lineCount: 0 })] });
    expect(s.prop<Array<{ label: string }>>('columns').map((c) => c.label)).toEqual(['Nombre', 'Estado', 'Líneas', 'Actualizado']);
    expect(s.wrapper.get('[data-testid="demo-item-lines"]').text()).toBe('sin líneas');
    expect(s.wrapper.get('[data-testid="demo-item-status"]').text()).toBe('Abierto');
    expect([s.testid('demo-items-add').text(), s.testid('demo-items-add').attributes('title'), s.testid('demo-items-add').attributes('aria-label')]).toEqual(['', 'Nuevo elemento', 'Nuevo elemento']);
  });
});

describe('ItemListPage: the status filter (WORKBOOK «Elementos»: All, Open, Done), behind the table funnel', () => {
  /** Value and visible text of each option of the panel's status select. */
  const options = (select: Pick<DOMWrapper<Element>, 'findAll'>) =>
    select.findAll('ion-select-option').map((o) => [(o.element as HTMLElement & { value?: unknown }).value, o.text()]);

  it('is the «Status» column filter of the table: the funnel opens its panel, «All» to begin with, then Open and Done', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop('fill')).toBe(true);
    expect(s.testid('demo-items-filters-count').exists(), 'no filter in use: the funnel counts nothing').toBe(false);
    const panel = await s.openFilters();
    const select = panel.get('[data-testid="demo-items-filter-status"]');
    expect(select.element.tagName).toBe('ION-SELECT');
    const el = select.element as HTMLElement & { value?: unknown; label?: string; interface?: string };
    expect([el.value, el.label ?? select.attributes('label'), el.interface ?? select.attributes('interface')]).toEqual(['', 'Status', 'popover']);
    expect(options(select)).toEqual([
      ['', 'All'],
      ['open', 'Open'],
      ['done', 'Done'],
    ]);
  });

  it('filters on the server: «Done» asks the query again with `status`, from the first page, and the funnel counts it; «All» drops it', async () => {
    const s = await setup();
    await s.show({ ...PAGE, total: 120 });
    await s.testid('demo-items-page-next').trigger('click');
    await flush();
    expect(s.params()).toEqual([{ limit: 50, offset: 50, sort: 'updated_at', dir: 'desc' }]);
    await s.filterBy('done');
    expect(s.params()).toEqual([{ status: 'done', limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.prop('page')).toBe(0);
    expect(s.prop('filters')).toEqual({ status: 'done' });
    expect(s.testid('demo-items-filters-count').text()).toBe('1');
    await s.filterBy('all');
    expect(s.params()).toEqual([{ limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.prop('filters')).toEqual({});
    expect(s.testid('demo-items-filters-count').exists()).toBe(false);
  });

  it('a value the query does not know is no filter at all', async () => {
    const s = await setup();
    await s.show(PAGE);
    s.table().vm.$emit('filtersChange', { status: 'archived' });
    await flush();
    expect(s.params()).toEqual([{ limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
    expect(s.prop('filters')).toEqual({});
  });

  it('combines with the search', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.filterBy('open');
    const bar = s.testid('demo-items-search').element as HTMLElement & { value?: string };
    bar.value = 'terr';
    bar.dispatchEvent(new CustomEvent('ionInput', { detail: { value: 'terr' } }));
    await flush();
    expect(s.params()).toEqual([{ search: 'terr', status: 'open', limit: 50, offset: 0, sort: 'updated_at', dir: 'desc' }]);
  });

  it('an empty answer under the filter says «No results», not «No items yet»', async () => {
    const s = await setup();
    await s.show(PAGE);
    await s.filterBy('done');
    await s.showOnNewStream(EMPTY);
    const empty = s.wrapper.findComponent(EmptyState);
    expect([empty.props('heading'), empty.props('message')]).toEqual(['No results', 'No item matches your search or filter.']);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(PAGE);
    const select = (await s.openFilters()).get('[data-testid="demo-items-filter-status"]');
    const el = select.element as HTMLElement & { label?: string };
    expect(el.label ?? select.attributes('label')).toBe('Estado');
    expect(options(select).map(([, text]) => text)).toEqual(['Todos', 'Abierto', 'Hecho']);
  });
});

describe('ItemListPage: the «Updated» column', () => {
  it('paints updated_at through the shared formatter, in the page language', async () => {
    const s = await setup();
    await s.show(PAGE);
    expect(s.prop<Array<{ key: string; cell?: string }>>('columns').at(-1)).toMatchObject({ key: 'updated_at', cell: 'updated' });
    const cells = s.wrapper.findAll('[data-testid="demo-item-updated"]').map((c) => c.text());
    expect(cells).toEqual([formatDateTime('2026-10-13T10:00:00Z', 'en'), formatDateTime('2026-10-13T10:00:00Z', 'en')]);
    expect(cells[0]).toMatch(/2026/);
  });

  it('in Spanish too', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(PAGE);
    expect(s.wrapper.get('[data-testid="demo-item-updated"]').text()).toBe(formatDateTime('2026-10-13T10:00:00Z', 'es'));
  });

  it('the page formats nothing by hand (shared formatters live in @erplora/ui)', () => {
    expect(source).not.toMatch(/Intl\.|toLocale|new Date\(/);
  });
});

describe('ItemListPage: the figures above the table (managers only)', () => {
  it('a manager sees the live figures of demo.item.stats above the table', async () => {
    const s = await setup();
    expect(s.client.stream.subscriptions('demo.item.stats')).toHaveLength(1);
    await s.show(PAGE);
    await s.result(s.call, 'demo.item.stats', { total: 2, open: 1, done: 1, lines: 3 });
    const stats = s.wrapper.findComponent(ItemStats);
    expect(stats.exists()).toBe(true);
    expect(
      stats.element.compareDocumentPosition(s.table().element) & Node.DOCUMENT_POSITION_FOLLOWING,
      'the figures come before the table',
    ).toBeTruthy();
    expect(['open', 'done', 'lines'].map((k) => s.testid(`demo-stats-${k}`).attributes('data-value'))).toEqual(['1', '1', '3']);
  });

  it('whoever cannot manage sees no figures and does not even ask for them (DEMO-F06)', async () => {
    const s = await setup({ session: EMPLOYEE });
    await s.show(PAGE);
    expect(s.wrapper.findComponent(ItemStats).exists()).toBe(false);
    expect(s.client.stream.subscriptions('demo.item.stats')).toHaveLength(0);
  });

  it('when the app is not active the figures go with the table', async () => {
    const s = await setup();
    s.call.push(errorFrame(subId(s.client, 'demo.item.list'), 'app_inactive'));
    await flush();
    expect(s.testid('demo-stats').exists()).toBe(false);
  });
});

describe('ItemListPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the bottom of the page', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });

  it('declares no section tabs: the demo has a single list, like its create and detail pages', async () => {
    const s = await setup();
    expect(s.wrapper.findComponent(AppPage).props('tabs')).toEqual([]);
    expect(s.wrapper.find('ion-footer.section-tabbar').exists()).toBe(false);
  });
});
