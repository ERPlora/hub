// Tables → Tables and Zones (TABLE-F01, TABLE-F02): a table or a zone opens in its window over its list with an address
// of its own (`open=<id>&modal=record`, kept by the table): a reload or a link opens it again, also when it is not on
// the page of the list, read by its id. Closing it takes it out of the address. Only who may change tables or zones
// opens one, as a tap on its row. The window carries «Copy link» and fills a phone's screen; «New table» and «New zone»
// are the usual sheet, empty and without an address.
import { afterEach, describe } from 'vitest';

import { EMPLOYEE, type MountOptions, mountTable, page } from '../__tests__/mount-table';
import { tableRow, zoneRow } from '../__tests__/tables';
import TableFormModal from '../components/TableFormModal.vue';
import ZoneFormModal from '../components/ZoneFormModal.vue';
import TablesPage from './TablesPage.vue';
import ZonesPage from './ZonesPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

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
  itOpensItsRecordAtItsAddress<{ id: string }>({
    ...screen,
    mount: async (options: MountOptions) => {
      const m = await mountTable(screen.page, { path: screen.path, ...options });
      await m.live();
      for (const [op, rows] of screen.lists) await m.result(op as never, page([...rows]));
      return m;
    },
    link: (id) => `${screen.path}?open=${id}&modal=record`,
    reader: EMPLOYEE,
  });
});
