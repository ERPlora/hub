// A page's test sees its DataTable as a phone shows it once it says how wide the box of the rows is.
import { DataTable } from '@erplora/ui/components';
import { createShellI18n } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';

import { layOutTables, PHONE_BOX_PX } from './table-box';

const COLUMNS = [
  { key: 'name', label: 'Name' },
  { key: 'status', label: 'Status', priority: 1 },
  { key: 'city', label: 'City', priority: 3 },
  { key: 'created', label: 'Created', priority: 2 },
];

function list() {
  return mount(DataTable, {
    props: { columns: COLUMNS, rows: [{ id: 'a', name: 'Ana', status: 'Active', city: 'Madrid', created: 'Today' }], testid: 't' },
    global: { plugins: [createShellI18n({ locale: 'en' })] },
  });
}

describe('layOutTables', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('keeps every column when the test says nothing: happy-dom lays nothing out', async () => {
    const wrapper = list();
    await nextTick();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Status', 'City', 'Created']);
  });

  it('gives a phone the name and the columns that fit, by priority, and the rest under the row', async () => {
    layOutTables(PHONE_BOX_PX);
    const wrapper = list();
    await nextTick();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Status', 'Created']);
    expect(await openRow(wrapper, 'a')).toEqual({ City: 'Madrid' });
  });
});
