// The quick notes and the sections hand their table the query they read with (BASE-F138): «Download» reads every note
// or section with the search and the order the list has set, never the page on screen; a section's tax by its name.
import { DataTable } from '@erplora/ui/components';
import type { OpName } from '@erplora/ui/sdk';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { flush, mountSale } from '../__tests__/mount-sale';
import DepartmentsPage from './DepartmentsPage.vue';
import QuickNotesPage from './QuickNotesPage.vue';

const EMPTY = { rows: [], total: 0, limit: 50, offset: 0 };

/** `screen` at `path` with the shell's «Download», its list `op` answered empty. */
async function setup(screen: Component, path: string, op: OpName) {
  const exportList = vi.fn(async () => {});
  const m = await mountSale(screen, { path, provide: provideListTools({ exportList }) });
  await m.live();
  await m.result(op, EMPTY);
  async function emit(event: string, ...args: unknown[]) {
    m.wrapper.findComponent(DataTable as unknown as Component).vm.$emit(event, ...args);
    await flush();
    await m.reopen();
  }
  return { ...m, emit, exportList };
}

describe('QuickNotesPage: the query of the list', () => {
  it('offers to download the notes with the search and the order it has set, never its page', async () => {
    const s = await setup(QuickNotesPage, '/sale/quick-notes', 'sale.quick_note.list');
    await s.emit('sortChange', { sort: 'text', dir: 'desc' });
    await s.emit('update:search', ' salt ');

    expect(offeredListTools(s.wrapper)).toContain('download');
    const query = { operation: 'sale.quick_note.list', params: { search: 'salt', sort: 'text', dir: 'desc' } };
    expect(listQueryOf(s.wrapper)).toEqual(query);
    const request = await downloadList(s.wrapper, 'csv');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request).toMatchObject({ ...query, format: 'csv' });
  });
});

describe('DepartmentsPage: the query of the list', () => {
  it('offers to download the sections with the search and the order it has set, the tax by its name', async () => {
    const s = await setup(DepartmentsPage, '/sale/departments', 'sale.department.list');
    await s.emit('update:search', 'fruit');

    expect(offeredListTools(s.wrapper)).toContain('download');
    const query = { operation: 'sale.department.list', params: { search: 'fruit', sort: 'sort_order', dir: 'asc' } };
    expect(listQueryOf(s.wrapper)).toEqual(query);
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request).toMatchObject({ ...query, format: 'xlsx' });
    expect(request.columns.map((column) => column.key)).toEqual(['name', 'tax_category_name', 'sort_order']);
  });
});
