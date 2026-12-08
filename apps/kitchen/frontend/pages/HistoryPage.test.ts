// Kitchen → History, «Kitchen history» (WORKBOOK «Pantallas · Historial»; KITCHEN-F25): what happened in
// the kitchen, newest first — Action, Ticket (its number), Dish, Who, Notes and When (the business's date and
// time) —, «Search ticket or notes…» and a filter by action. Whoever may not read it is told so.
import { DataTable } from '@erplora/ui/components';
import { columnHeaders, listQueryOf, openRow } from '@erplora/ui/testing/data-table';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { entry, NOW, SETTINGS } from '../__tests__/kitchen';
import { errorFrame, flush, type MountOptions, mountKitchen, page, VIEWER } from '../__tests__/mount-kitchen';
import HistoryPage from './HistoryPage.vue';
import { listFillProblems } from '../../../../frontend/testing/list-fill';
import { layOutPhone } from '../../../../frontend/testing/table-box';

/** A prop of a mounted component, whatever its type (a generic component's props read as `never`). */
const prop = (wrapper: { props: () => unknown }, name: string): unknown => (wrapper.props() as Record<string, unknown>)[name];

const OP = 'kitchen.log.list';

async function setup(options: MountOptions = {}) {
  const m = await mountKitchen(HistoryPage, { path: '/kitchen/history', ...options });
  await m.live();
  const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
  const show = async (rows: unknown[]) => {
    await m.result('kitchen.settings.get', SETTINGS);
    await m.result(OP, page(rows));
  };
  return { ...m, table, show };
}

describe('HistoryPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it('lists what happened with the old columns, in the business’s time', async () => {
    const s = await setup();
    expect(s.find('kitchen-history-title').text()).toBe('Kitchen history');
    await s.show([
      entry('l2', { action: 'item_voided', item_name: 'Fries', notes: 'Cold', created_at: '2026-10-14T10:58:00Z' }),
      entry('l1', { action: 'item_ready', item_name: 'Burger', actor: 'marta', by_platform: false, station_name: 'Grill' }),
    ]);
    expect((prop(s.table(), 'columns') as Array<{ label: string }>).map((c) => c.label)).toEqual(['Action', 'Ticket', 'Dish', 'Who', 'Notes', 'When']);
    const text = s.wrapper.text();
    for (const words of ['Dish voided', 'Fries', 'Cold', '10/14/26, 12:58', 'Dish ready', 'marta', 'System']) expect(text, words).toContain(words);
  });

  it('«Who» says «Sistema» for what the platform did, never its own mark; a person and an API key keep their name (hub#1445)', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([
      entry('l1', { action: 'ready', actor: 'flow_run:0199e7a0-0000-7000-8000-000000000001' }),
      entry('l2', { action: 'served', actor: 'system' }),
      entry('l3', { action: 'started', actor: 'copy_recovery:0199e7a0-0000-7000-8000-000000000002' }),
      entry('l4'),
      entry('l5', { action: 'started', actor: 'Marta Ruiz', by_platform: false }),
      entry('l6', { action: 'rushed', actor: 'API · Zapier', by_platform: false }),
    ]);
    const who = (prop(s.table(), 'columns') as Array<{ key: string; format: (value: unknown, row: unknown) => string }>).find((c) => c.key === 'actor')!;
    const rows = prop(s.table(), 'rows') as Array<{ actor: string }>;
    expect(rows.map((row) => who.format(row.actor, row))).toEqual(['Sistema', 'Sistema', 'Sistema', 'Sistema', 'Marta Ruiz', 'API · Zapier']);
    expect(s.wrapper.text()).not.toContain('flow_run:');
  });

  it('searches and filters by action on the server', async () => {
    const s = await setup();
    await s.show([]);
    s.table().vm.$emit('update:search', '0012');
    s.table().vm.$emit('filtersChange', { action: 'cancelled' });
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ search: '0012', action: 'cancelled', sort: '-created_at', limit: 50, offset: 0 }]);
    // The box promises what the search finds (the ticket or the notes); the action is the filter.
    expect(prop(s.table(), 'searchPlaceholder')).toBe('Search ticket or notes…');
  });

  it('sorts on the server by action or by when, the newest first to begin with', async () => {
    const s = await setup();
    await s.show([]);
    const columns = prop(s.table(), 'columns') as Array<{ key: string; sortable?: boolean }>;
    expect(columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['action', 'created_at']);
    expect([prop(s.table(), 'sort'), prop(s.table(), 'sortDir')]).toEqual(['created_at', 'desc']);
    s.table().vm.$emit('sortChange', { sort: 'action', dir: 'asc' });
    await flush();
    await s.reopen();
    expect(s.params(OP)).toEqual([{ sort: 'action', limit: 50, offset: 0 }]);
  });

  it('says when there is nothing yet', async () => {
    const s = await setup();
    await s.show([]);
    expect(s.find('kitchen-history-empty').text()).toContain('No recent kitchen activity.');
  });

  it('tells whoever may not read it', async () => {
    const s = await setup({ session: VIEWER });
    s.net.lastStream().push(errorFrame(s.subId(OP), 'permission_denied'));
    await flush();
    expect(s.find('kitchen-history-forbidden').exists()).toBe(true);
  });

  it('speaks Spanish', async () => {
    const s = await setup({ locale: 'es' });
    await s.show([entry('l1')]);
    expect(s.find('kitchen-history-title').text()).toBe('Historial de cocina');
    expect(s.wrapper.text()).toContain('Recibida');
  });
});

describe('HistoryPage on a phone', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps what happened and when, and opens with the ticket, the dish, who and the notes', async () => {
    layOutPhone();
    const s = await setup();
    await s.show([entry('l1', { action: 'item_voided', item_name: 'Fries', notes: 'Cold' })]);
    expect(columnHeaders(s.wrapper)).toEqual(['Action', 'When']);
    expect(Object.keys(await openRow(s.wrapper, 'l1'))).toEqual(['Ticket', 'Dish', 'Who', 'Notes']);
  });
});

describe('HistoryPage: the list fills the page', () => {
  it('AppPage `fill` and its DataTable `fill`, only stacks between them: from the topbar to the tabbar', async () => {
    const s = await setup();
    expect(listFillProblems(s.wrapper)).toEqual([]);
  });
});

describe('HistoryPage: the query of the list', () => {
  it('hands its table the history with the search, the filter and the order it has set, never its page, for «Download» and «Analyze»', async () => {
    const s = await setup();
    await s.show([entry('l1')]);
    s.table().vm.$emit('update:search', '0012');
    s.table().vm.$emit('filtersChange', { action: 'cancelled' });
    s.table().vm.$emit('sortChange', { sort: 'action', dir: 'asc' });
    await flush();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: OP, params: { search: '0012', action: 'cancelled', sort: 'action' } });
  });
});
