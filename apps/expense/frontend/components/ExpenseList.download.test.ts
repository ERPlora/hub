// The list of expenses hands its table the query it reads with (BASE-F138): «Download» and «Analyze» read the whole
// list with the period, the filters, the search and the order it has set, never the page on screen; each status in the
// reader's words, the register entry as the list shows it and the supplier it is filtered by named in the heading.
import { DataTable, type DataTableFilterField } from '@erplora/ui/components';
import { downloadList, listQueryOf, offeredListTools, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { filtersSaid } from '../../../../base/frontend/__tests__/list-download';
import { expensePage, expenseRow } from '../__tests__/fixtures';
import { flush, mountExpense, onListDay } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';

async function setup(path: string, answers = {}) {
  const exportList = vi.fn(async () => undefined);
  const s = await mountExpense(ExpenseList, { path, answers, provide: provideListTools({ exportList }) });
  await s.live();
  const table = () => s.wrapper.findComponent(DataTable as unknown as Component);
  return { ...s, table, exportList };
}

describe('ExpenseList: «Download»', () => {
  onListDay();

  it('downloads the expenses of the period with the filters, the search and the order the list has set', async () => {
    const s = await setup('/expense/expenses?status=to_review&search=luz');
    expect(listQueryOf(s.wrapper)).toEqual({
      operation: 'expense.expense.list',
      params: { search: 'luz', status: 'to_review', date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc' },
    });
    expect(offeredListTools(s.wrapper)).toEqual(['download']);
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(s.exportList).toHaveBeenCalledWith(request);
    expect(request.columns.map((column) => column.key)).toEqual(['title', 'registry', 'number', 'issue_date', 'base', 'vat', 'total', 'status', 'paid', 'due_date']);
    expect(request.columns.find((column) => column.key === 'status')?.options).toEqual({
      reading: 'Reading',
      to_review: 'To review',
      confirmed: 'Confirmed',
      unpaid: 'Pending payment',
      overdue: 'Overdue',
    });
  });

  it('writes the due date, which «Payment» paints under a pending one, in a column of its own (hub#4939)', async () => {
    const s = await setup('/expense/expenses');
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request.columns.slice(-2).map((column) => [column.key, column.label])).toEqual([
      ['paid', 'Payment'],
      ['due_date', 'Due date'],
    ]);
  });

  it('says the days of the period picked above the table, after its own filters; none with every date', async () => {
    const s = await setup('/expense/expenses?status=to_review');
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Status: To review', 'Date: Dec 1 – 31, 2026']);
    const every = await setup('/expense/expenses?period=all');
    expect(filtersSaid(await downloadList(every.wrapper, 'pdf'))).toEqual([]);
  });

  it('names the supplier it is filtered by, as it was picked in its filter', async () => {
    const supplier = { id: 's1', name: 'Iberdrola', tax_id: 'A95758389', expense_count: 3 };
    const s = await setup('/expense/expenses', { '/api/expense/suppliers': [200, { rows: [supplier], total: 1, limit: 10, offset: 0 }] });
    await s.result('expense.expense.list', expensePage({ rows: [expenseRow()] }));
    const field = () => ((s.table().props() as { filterFields: DataTableFilterField[] }).filterFields).find((one) => one.key === 'supplier_id');
    const lookup = field() as { load: (query: string) => Promise<unknown> };
    await lookup.load('iber');
    await s.router.replace({ query: { supplier_id: 's1' } });
    await flush();
    expect(field()).toMatchObject({ selected: { value: 's1', label: 'Iberdrola' } });
  });

  it('names the supplier a link or a reload brings, whom nobody searched for', async () => {
    const supplier = { id: 's1', name: 'Iberdrola', tax_id: 'A95758389', expense_count: 3 };
    const s = await setup('/expense/expenses?period=all&supplier_id=s1', { '/api/expense/suppliers/detail': [200, supplier] });
    expect(filtersSaid(await downloadList(s.wrapper, 'pdf'))).toEqual(['Supplier: Iberdrola']);
  });
});
