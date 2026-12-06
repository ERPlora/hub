// happy-dom lays nothing out, so a DataTable in a page test measures a 0 px box and keeps every column in the table.
// `layOutTables` gives that box a width, as a phone leaves it, so a page test sees which columns stay in the table
// and which wait under the row.
import { DataTable } from '@erplora/ui/components';
import { createShellI18n } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { layOutTables, PHONE_BOX_PX } from './table-box';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', priority: 1 },
  { key: 'email', label: 'Email', priority: 2 },
  { key: 'notes', label: 'Notes', priority: 3 },
];
const ROWS = [{ id: 'r1', name: 'Ana', status: 'Active', email: 'ana@example.com', notes: 'Mornings' }];
const Table = {
  components: { DataTable },
  data: () => ({ columns: COLUMNS, rows: ROWS }),
  template: '<DataTable :columns="columns" :rows="rows" row-key="id" />',
};

async function mountTable() {
  const wrapper = mount(Table, { global: { plugins: [createShellI18n({ locale: 'en' })] }, attachTo: document.body });
  await flushPromises();
  return wrapper;
}

describe('layOutTables', () => {
  it('a phone keeps the name and what fits by priority; the rest waits under the row', async () => {
    layOutTables(PHONE_BOX_PX);
    const wrapper = await mountTable();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Status', 'Email']);
    expect(await openRow(wrapper, 'r1')).toEqual({ Notes: 'Mornings' });
  });

  it('undoes itself when the test ends: the next table measures nothing and keeps every column', async () => {
    expect(columnHeaders(await mountTable())).toEqual(['Name', 'Status', 'Email', 'Notes']);
  });

  it('a wide box keeps every column', async () => {
    layOutTables(1200);
    expect(columnHeaders(await mountTable())).toEqual(['Name', 'Status', 'Email', 'Notes']);
  });
});
