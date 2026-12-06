import { DataTable } from '@erplora/ui/components';
import { createShellI18n } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { nextTick } from 'vue';

import { PHONE_TABLE_PX, tableBox } from './table-box';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', priority: 1 },
  { key: 'amount', label: 'Amount', priority: 2 },
  { key: 'reference', label: 'Reference', priority: 3 },
];
const ROWS = [{ id: 'a', name: 'Ana', status: 'Open', amount: '€5.00', reference: 'R-1' }];

async function mountTable() {
  const wrapper = mount(DataTable, { props: { columns: COLUMNS, rows: ROWS }, global: { plugins: [createShellI18n({ locale: 'en' })] } });
  await nextTick();
  await nextTick();
  return wrapper;
}

describe('tableBox', () => {
  it('without it the box measures nothing and every column stays in the table', async () => {
    expect(columnHeaders(await mountTable())).toEqual(['Name', 'Status', 'Amount', 'Reference']);
  });

  it('on a phone the table keeps what fits, by priority, and the rest waits under the row', async () => {
    tableBox(PHONE_TABLE_PX);
    const wrapper = await mountTable();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Status', 'Amount']);
    expect(await openRow(wrapper, 'a')).toEqual({ Reference: 'R-1' });
  });

  it('a wide box keeps every column', async () => {
    tableBox(1200);
    expect(columnHeaders(await mountTable())).toEqual(['Name', 'Status', 'Amount', 'Reference']);
  });
});
