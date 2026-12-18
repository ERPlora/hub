import { DataTable } from '@erplora/ui/components';
import { columnHeaders, downloadList, listQueryOf, openRow, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone } from '../../../../frontend/testing/table-box';
import { ACCOUNTANT, flush, mountExpense } from '../__tests__/mount-expense';
import SupplierList from './SupplierList.vue';

const SUPPLIER = { id: 's1', name: 'Iberdrola', tax_id: 'A95758389', expense_count: 3, created_at: '2026-01-01', updated_at: '2026-01-01' };
const PAGE = { rows: [SUPPLIER], total: 1, limit: 50, offset: 0 };

async function setup(session?: typeof ACCOUNTANT) {
  const mounted = await mountExpense(SupplierList, { session });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  const prop = <T = unknown>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  return { ...mounted, table, prop };
}

describe('SupplierList', () => {
  it('lists suppliers with search, pagination and expense counts', async () => {
    const s = await setup();
    expect(s.params('expense.supplier.list')).toEqual([{ sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
    expect(s.prop('loading')).toBe(true);
    await s.result('expense.supplier.list', PAGE);
    expect(s.prop<{ key: string }[]>('columns').map((column) => column.key)).toEqual(['name', 'tax_id', 'expense_count']);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Tax ID', 'Expenses']);
    expect(s.wrapper.text()).toContain('Iberdrola');
    expect(s.wrapper.text()).toContain('3');
  });

  it('on a phone keeps the name; what does not fit waits under the row', async () => {
    layOutPhone();
    const s = await setup();
    await s.result('expense.supplier.list', PAGE);
    expect(columnHeaders(s.wrapper)[0]).toBe('Name');
    const under = await openRow(s.wrapper, SUPPLIER.id);
    expect([...columnHeaders(s.wrapper).slice(1), ...Object.keys(under)].sort()).toEqual(['Expenses', 'Tax ID']);
  });

  it('searches on the server', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', '  Iber  ');
    await flush();
    expect(s.params('expense.supplier.list')).toEqual([{ search: 'Iber', sort: 'name', dir: 'asc', limit: 50, offset: 0 }]);
  });

  it('sorts on the server by name, tax ID or expenses, from the first page; a search starts from it too', async () => {
    const s = await setup();
    const columns = (s.table().props() as Record<string, unknown>).columns as { key: string; sortable?: boolean }[];
    expect(columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['name', 'tax_id', 'expense_count']);
    s.table().vm.$emit('pageChange', 1);
    await flush();
    expect(s.params('expense.supplier.list')).toEqual([{ sort: 'name', dir: 'asc', limit: 50, offset: 50 }]);
    s.table().vm.$emit('sortChange', { sort: 'expense_count', dir: 'desc' });
    await flush();
    expect(s.params('expense.supplier.list')).toEqual([{ sort: 'expense_count', dir: 'desc', limit: 50, offset: 0 }]);
    s.table().vm.$emit('pageChange', 1);
    s.table().vm.$emit('update:search', 'Iber');
    await flush();
    expect(s.params('expense.supplier.list')).toEqual([{ search: 'Iber', sort: 'expense_count', dir: 'desc', limit: 50, offset: 0 }]);
  });

  it('offers no editor to a read-only person', async () => {
    const s = await setup(ACCOUNTANT);
    await s.result('expense.supplier.list', PAGE);
    expect(s.prop('rowClickable')).toBe(false);
    expect(s.prop('actions')).toEqual([]);
  });

  it('downloads the suppliers with the search and the order the list has set', async () => {
    const exportList = vi.fn(async () => undefined);
    const mounted = await mountExpense(SupplierList, { provide: provideListTools({ exportList }) });
    await mounted.live();
    await mounted.result('expense.supplier.list', PAGE);
    const table = mounted.wrapper.findComponent(DataTable as unknown as Component);
    table.vm.$emit('update:search', ' iber ');
    table.vm.$emit('sortChange', { sort: 'expense_count', dir: 'desc' });
    await flush();
    expect(listQueryOf(mounted.wrapper)).toEqual({ operation: 'expense.supplier.list', params: { search: 'iber', sort: 'expense_count', dir: 'desc' } });
    const request = await downloadList(mounted.wrapper, 'csv');
    expect(exportList).toHaveBeenCalledWith(request);
    expect(request.columns.map((column) => column.key)).toEqual(['name', 'tax_id', 'expense_count']);
  });
});
