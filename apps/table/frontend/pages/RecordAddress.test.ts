// Tables → Tables and Zones (TABLE-F01, TABLE-F02): a table or a zone opens in its window over its list with an address
// of its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when it is not on
// the page of the list, read by its id. Closing it takes it out of the address. Only who may change tables or zones
// opens one, as a tap on its row. The window carries «Copy link» and fills a phone's screen; «New table» and «New zone»
// are the usual sheet, empty and without an address.
import { DataTable, FormModal } from '@erplora/ui/components';
import { afterEach, describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { EMPLOYEE, flush, type MountOptions, mountTable, page } from '../__tests__/mount-table';
import { tableRow, zoneRow } from '../__tests__/tables';
import TableFormModal from '../components/TableFormModal.vue';
import ZoneFormModal from '../components/ZoneFormModal.vue';
import TablesPage from './TablesPage.vue';
import ZonesPage from './ZonesPage.vue';

afterEach(() => {
  document.body.innerHTML = '';
});

const ZONES = [zoneRow(), zoneRow({ id: 'z2', name: 'Terrace' })];
const TABLES = [tableRow(), tableRow({ id: 't2', number: '5', label: '5 (Dining room)' })];

const SCREENS = [
  {
    name: 'Tables',
    page: TablesPage,
    path: '/table/tables',
    lists: [
      ['table.zone.list', ZONES],
      ['table.table.list', TABLES],
    ],
    rows: TABLES,
    elsewhere: tableRow({ id: 't9', number: '9', label: '9 (Terrace)' }),
    detail: '/api/table/tables/detail',
    window: TableFormModal,
    prop: 'table',
  },
  {
    name: 'Zones',
    page: ZonesPage,
    path: '/table/zones',
    lists: [['table.zone.list', ZONES]],
    rows: ZONES,
    elsewhere: zoneRow({ id: 'z9', name: 'Bar' }),
    detail: '/api/table/zones/detail',
    window: ZoneFormModal,
    prop: 'zone',
  },
] as const;

describe.each(SCREENS)('$name: the record open in its window has its own address', (screen) => {
  async function setup(options: MountOptions = {}) {
    const m = await mountTable(screen.page, { path: screen.path, ...options });
    await m.live();
    for (const [op, rows] of screen.lists) await m.result(op as never, page([...rows]));
    const table = () => m.wrapper.findComponent(DataTable as unknown as Component);
    const window = () => m.wrapper.findComponent(screen.window as Component);
    const said = (name: string) => (window().props() as Record<string, unknown>)[name];
    const form = () => window().findComponent(FormModal);
    /** The record the table keeps in the address. */
    const record = () => (table().props() as Record<string, unknown>).record;
    const reads = () => m.sent().filter((call) => call.path === screen.detail);
    return { ...m, table, window, said, form, record, reads };
  }

  it('a tap on a row opens it in its window and names it to the table, which keeps it in the address; closing it takes it out', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', screen.rows[1]);
    await flush();
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.rows[1].id, true, screen.rows[1]]);
    expect(s.reads()).toEqual([]);
    s.window().vm.$emit('update:open', false);
    await flush();
    expect([s.record(), s.said('open')]).toEqual([null, false]);
  });

  it('its «Edit» opens the same window at the same address', async () => {
    const s = await setup();
    s.table().vm.$emit('action', { actionId: 'edit', row: screen.rows[0] });
    await flush();
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.rows[0].id, true, screen.rows[0]]);
  });

  it('a link to one that is not on the page of the list reads it by its id and opens it', async () => {
    const s = await setup({ path: `${screen.path}?open=${screen.elsewhere.id}&modal=record`, answers: { [screen.detail]: [200, screen.elsewhere] } });
    await flush();
    expect(s.reads().map((call) => call.query)).toEqual([{ id: screen.elsewhere.id }]);
    expect([s.record(), s.said('open'), s.said(screen.prop)]).toEqual([screen.elsewhere.id, true, screen.elsewhere]);
  });

  it('who may not change them gets no window from a link, and nothing is read', async () => {
    const s = await setup({ session: EMPLOYEE, path: `${screen.path}?open=${screen.rows[0].id}&modal=record` });
    await flush();
    expect([s.record(), s.said('open'), s.reads()]).toEqual([null, false, []]);
  });

  it('the window carries «Copy link» and fills a phone; «New» is the sheet without it and without an address', async () => {
    const s = await setup();
    s.table().vm.$emit('rowClick', screen.rows[0]);
    await flush();
    expect([s.form().props('copyLink'), s.form().props('phoneLayout')]).toEqual([true, 'fullscreen']);
    s.window().vm.$emit('update:open', false);
    await flush();
    s.table().vm.$emit('add');
    await flush();
    expect([s.said(screen.prop), s.said('open'), s.form().props('copyLink'), s.form().props('phoneLayout'), s.record()]).toEqual([
      null,
      true,
      false,
      'sheet',
      null,
    ]);
  });
});
