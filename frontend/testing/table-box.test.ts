import { DataTable } from '@erplora/ui/components';
import { createShellI18n } from '@erplora/ui/shell';
import { columnHeaders, openRow } from '@erplora/ui/testing/data-table';
import { flushPromises, mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';

import { layOutPhone, layOutTables, measureWords } from './table-box';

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
const PHONE_QUERY = '(max-width: 640px)';

async function mountTable() {
  const wrapper = mount(Table, { global: { plugins: [createShellI18n({ locale: 'en' })] }, attachTo: document.body });
  await flushPromises();
  return wrapper;
}

describe('layOutPhone', () => {
  it('a phone keeps the name and what fits by priority; the rest waits under the row', async () => {
    layOutPhone();
    const wrapper = await mountTable();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Status', 'Email']);
    expect(await openRow(wrapper, 'r1')).toEqual({ Notes: 'Mornings' });
  });

  it('judges the media queries at a phone’s window', () => {
    layOutPhone();
    expect(window.matchMedia(PHONE_QUERY).matches).toBe(true);
  });

  it('undoes itself when the test ends: the next table measures nothing and the window is no phone', async () => {
    expect(window.matchMedia(PHONE_QUERY).matches).toBe(false);
    expect(columnHeaders(await mountTable())).toEqual(['Name', 'Status', 'Email', 'Notes']);
  });
});

describe('layOutTables', () => {
  it('a wide box keeps every column, in a window wider than a phone', async () => {
    layOutTables(1200);
    expect(window.matchMedia(PHONE_QUERY).matches).toBe(false);
    expect(columnHeaders(await mountTable())).toEqual(['Name', 'Status', 'Email', 'Notes']);
  });

  it('after a phone, judges the media queries again at the test’s own window', () => {
    layOutPhone();
    layOutTables(560);
    expect(window.matchMedia(PHONE_QUERY).matches).toBe(false);
  });

  it('a box narrower than every column leaves only the name in the table', async () => {
    layOutTables(120);
    expect(columnHeaders(await mountTable())).toEqual(['Name']);
  });
});

describe('measureWords', () => {
  const LONG_NAME = [{ ...ROWS[0], name: 'Supercalifragilisticexpialidocious' }];

  it('measures each word, so a long word of the name sends the less important columns under the row, never the last', async () => {
    layOutPhone();
    measureWords();
    const wrapper = mount({ ...Table, data: () => ({ columns: COLUMNS, rows: LONG_NAME }) }, {
      global: { plugins: [createShellI18n({ locale: 'en' })] },
      attachTo: document.body,
    });
    await flushPromises();
    expect(columnHeaders(wrapper)).toEqual(['Name', 'Status']);
  });

  it('undoes itself when the test ends: a word measures nothing again', () => {
    const range = document.createRange();
    range.selectNodeContents(document.createTextNode('word'));
    expect(range.getClientRects()[0]?.width ?? 0).toBe(0);
  });
});
