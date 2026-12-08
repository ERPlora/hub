// «Special days» of Schedules → Special days (SCHEDULE-F04, F06, F13; WORKBOOK «Pantallas»): the live
// `schedule.special_day.list` in a server-side DataTable — Date, Name, Status (closed or its hours) and
// Yearly —, «Search special day…», filters behind the table's funnel by date (from–to), name, status and
// yearly, sort by column,
// 50 a page by date. «+» opens «New special day» for whoever can add; a row or «Edit» opens «Edit ·
// {name}» for whoever can change; «Delete» asks ««{name}» will be deleted…» first. An employee only
// reads.
import { ConfirmDialog, DataTable, EmptyState } from '@erplora/ui/components';
import { columnHeaders, openRow, rowCells } from '@erplora/ui/testing/data-table';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { pick } from '../../../../base/frontend/__tests__/date-time-fields';
import type { SpecialDayOut } from '../operations';
import { errorFrame, flush, type MountOptions, mountSchedule, page, settle } from '../__tests__/mount-schedule';
import { itNamesTheListThatDoesNotLoad, itOnlyReadsForAnEmployee } from '../__tests__/list-checks';
import SpecialDayFormModal from './SpecialDayFormModal.vue';
import SpecialDaysList from './SpecialDaysList.vue';
import { layOutPhone } from '../../../../frontend/testing/table-box';

const OP = 'schedule.special_day.list';
const day = (id: string, over: Partial<SpecialDayOut> = {}): SpecialDayOut => ({
  id,
  date: '2026-12-25',
  name: 'Christmas',
  is_closed: true,
  recurring_yearly: true,
  notes: '',
  intervals: [],
  ...over,
});
const ROWS = [
  day('sd1', { date: '2026-12-24', name: 'Christmas Eve', is_closed: false, recurring_yearly: false, intervals: [
    { open_time: '10:00:00', close_time: '13:00:00' },
    { open_time: '17:00:00', close_time: '19:00:00' },
  ] }),
  day('sd2'),
];

async function setup(options: MountOptions = {}) {
  const m = await mountSchedule(SpecialDaysList, { path: '/schedule/special-days', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const rows = () => m.wrapper.findAll('[data-testid="schedule-special-days-row"]');
  const cells = (i: number) => rowCells(m.wrapper, rows()[i].attributes('data-id') ?? '');
  async function action(id: string, actionId: string) {
    await m.find(`schedule-special-days-row-${id}-${actionId}`).trigger('click');
    await settle();
  }
  async function filter(values: Record<string, string>) {
    table().vm.$emit('update:filters', values);
    await flush();
  }
  return { ...m, table, prop, rows, cells, action, filter, show: (data: unknown) => m.result(OP, data) };
}

describe('SpecialDaysList', () => {
  it('follows schedule.special_day.list, 50 by date from the first, under «Special days»', async () => {
    const s = await setup();
    expect(s.params(OP)).toEqual([{ sort: 'date', dir: 'asc', limit: 50, offset: 0 }]);
    expect(s.find('schedule-special-days-heading').text()).toBe('Special days');
    await s.show(page(ROWS));
    expect(s.table().props()).toMatchObject({ serverSide: true, searchable: true, testid: 'schedule-special-days', pageSize: 50, total: 2 });
    expect(s.prop('searchPlaceholder')).toBe('Search special day…');
  });

  it('paints Date, Name, Status and Yearly; an open day says its hours', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.prop<Array<{ key: string; label: string; sortable?: boolean }>>('columns').map((c) => [c.key, c.label, !!c.sortable])).toEqual([
      ['date', 'Date', true],
      ['name', 'Name', true],
      ['is_closed', 'Status', true],
      ['recurring_yearly', 'Yearly', true],
    ]);
    expect(s.cells(0).slice(0, 4)).toEqual(['12/24/2026', 'Christmas Eve', '10:00 AM–1:00 PM · 5:00 PM–7:00 PM', 'No']);
    expect(s.cells(1).slice(0, 4)).toEqual(['12/25/2026', 'Christmas', 'Closed', 'Yes']);
  });

  it('filters behind the table funnel: date (from–to), name, status and yearly on their columns', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect(s.find('schedule-special-days-filters-toggle').exists()).toBe(true);
    type Filter = { type: string; key?: string; keys?: string[]; options?: Array<{ value: string; label: string }> };
    const columns = s.prop<Array<{ key: string; label: string; filter?: Filter }>>('columns');
    expect(columns.map((c) => [c.label, c.filter?.key ?? c.key, c.filter?.type, c.filter?.keys])).toEqual([
      ['Date', 'date', 'daterange', ['date_from', 'date_to']],
      ['Name', 'name', 'text', undefined],
      ['Status', 'is_closed', 'select', undefined],
      ['Yearly', 'recurring_yearly', 'boolean', undefined],
    ]);
    expect(columns[2].filter?.options).toEqual([
      { value: 'true', label: 'Closed' },
      { value: 'false', label: 'Open' },
    ]);
  });

  it('the funnel panel applies on «Apply» and counts the filters in use', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    await s.find('schedule-special-days-filters-toggle').trigger('click');
    await flush();
    const panel = s.find('schedule-special-days-filters-panel');
    const set = (name: string, event: string, value: string) =>
      panel.get(`[data-testid="schedule-special-days-filter-${name}"]`).element.dispatchEvent(new CustomEvent(event, { detail: { value } }));
    await pick(panel.get('[data-testid="schedule-special-days-filter-date_from"]').element, '2026-12-01');
    set('name', 'ionInput', 'eve');
    set('recurring_yearly', 'ionChange', 'false');
    await flush();
    await panel.get('[data-testid="schedule-special-days-filters-apply"]').trigger('click');
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ date_from: '2026-12-01', name: 'eve', recurring_yearly: false, sort: 'date', dir: 'asc', limit: 50, offset: 0 }]);
    expect(s.find('schedule-special-days-filters-count').text()).toBe('3');
  });

  it('on a phone, the date and its name; the rest waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.show(page(ROWS));
    expect(columnHeaders(s.wrapper)).toEqual(['Date', 'Name']);
    expect(await openRow(s.wrapper, 'sd1')).toEqual({ Status: '10:00 AM–1:00 PM · 5:00 PM–7:00 PM', Yearly: 'No' });
  });

  it('its funnel says it is the special days’ (the screen has two lists)', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    const name = (hook: string) => s.find(`schedule-special-days-${hook}`).attributes('aria-label');
    expect(name('filters-toggle')).toBe('Special day filters');
    await s.filter({ name: 'eve' });
    expect(name('filters-toggle')).toBe('Special day filters (1 active)');
  });

  it('the filters and the search ask the server again from the first page', async () => {
    const s = await setup();
    await s.filter({ date_from: '2026-12-01', date_to: '2026-12-31', is_closed: 'false', recurring_yearly: 'true', name: 'eve' });
    await s.reopen();
    expect(s.params(OP)).toEqual([
      { date_from: '2026-12-01', date_to: '2026-12-31', is_closed: false, recurring_yearly: true, name: 'eve', sort: 'date', dir: 'asc', limit: 50, offset: 0 },
    ]);
    s.table().vm.$emit('sortChange', { sort: 'name', dir: 'desc' });
    await flush();
    await s.reopen();
    expect(s.params(OP)[0]).toMatchObject({ sort: 'name', dir: 'desc' });
  });

  it('«Sin días especiales.» when there is none; «No results» when a filter finds nothing', async () => {
    const s = await setup();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No special days.');
    await s.filter({ name: 'x' });
    await s.reopen();
    await s.show(page([]));
    expect(s.wrapper.findComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('who can add opens «New special day»; a row or «Edit» opens it with the day', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    expect([s.prop('addable'), s.prop('rowClickable')]).toEqual([true, true]);
    expect(s.prop<Array<{ id: string; icon: string }>>('actions').map((a) => [a.id, a.icon])).toEqual([
      ['edit', 'create-outline'],
      ['delete', 'trash-outline'],
    ]);
    const modal = () => s.wrapper.findComponent(SpecialDayFormModal);
    s.table().vm.$emit('add');
    await flush();
    expect([modal().props('open'), modal().props('specialDay')]).toEqual([true, null]);
    modal().vm.$emit('update:open', false);
    s.table().vm.$emit('rowClick', ROWS[1]);
    await flush();
    expect([modal().props('open'), modal().props('specialDay')]).toEqual([true, ROWS[1]]);
  });

  it('«Delete» asks first with the name, then sends schedule.special_day.delete; a refusal goes above the table', async () => {
    const s = await setup();
    await s.show(page(ROWS));
    s.answer(404, { error: { code: 'not_found', message: 'That special day does not exist in this business.' } });
    await s.action('sd2', 'delete');
    const dialog = s.wrapper.findComponent(ConfirmDialog);
    expect([dialog.props('open'), dialog.props('title'), dialog.props('message'), dialog.props('confirmLabel')]).toEqual([
      true,
      'Delete',
      '“Christmas” will be deleted. This cannot be undone.',
      'Delete',
    ]);
    dialog.vm.$emit('confirm');
    await settle();
    expect(s.sent()).toEqual([{ method: 'POST', path: '/api/schedule/special_days/delete', query: {}, body: { id: 'sd2' } }]);
    expect(s.find('schedule-special-days-error').text()).toContain('That special day does not exist in this business.');
  });

  itOnlyReadsForAnEmployee(setup, page(ROWS));

  itNamesTheListThatDoesNotLoad(setup, OP, 'No se han podido cargar los días especiales.');

  it('a failure that is not a block is the table’s, with «Retry»', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(s.subId(OP), 'boom'));
    await flush();
    expect(s.prop('error')).toBe('msg boom');
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show(page(ROWS));
    expect(s.find('schedule-special-days-heading').text()).toBe('Días especiales');
    expect(s.cells(0).slice(0, 4)).toEqual(['24/12/2026', 'Christmas Eve', '10:00–13:00 · 17:00–19:00', 'No']);
    expect(s.cells(1)[2]).toBe('Cerrado');
    expect(s.prop('searchPlaceholder')).toBe('Buscar día especial…');
    const name = (hook: string) => s.find(`schedule-special-days-${hook}`).attributes('aria-label');
    expect(name('filters-toggle')).toBe('Filtros de días especiales');
    await s.filter({ name: 'eve' });
    expect(name('filters-toggle')).toBe('Filtros de días especiales (1 activo)');
    await s.filter({ name: 'eve', is_closed: 'true' });
    expect(name('filters-toggle')).toBe('Filtros de días especiales (2 activos)');
  });
});

// The special days hand their table the query they are read with (BASE-F138, REPORTS-F09): «Download» and «Analyze»
// read every special day with the search, the filters and the order the list has set, never the page on screen.
describe('SpecialDaysList: the query of the list', () => {
  it('is the special days with the search, the filters and the order the list has set', async () => {
    const s = await setup();
    await s.filter({ name: 'eve', recurring_yearly: 'true' });
    s.table().vm.$emit('update:search', ' navidad ');
    await flush();
    expect(s.prop('listQuery')).toEqual({
      operation: OP,
      params: { name: 'eve', recurring_yearly: true, search: 'navidad', sort: 'date', dir: 'asc' },
    });
  });
});
