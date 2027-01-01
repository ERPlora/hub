// The figures over the Expenses list (EXPENSE-F10): they add up what the list shows with its search, filters and
// period, and a figure pressed filters the list by its status, kept in the address like any other filter. The status
// filter offers the same two statuses the figures pick, read with the same rule on the server.
import { DataTable, type DataTableColumn, StatStrip } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { flush, mountExpense, onListDay } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';

async function setup(path = '/expense/expenses', locale: 'en' | 'es' = 'en') {
  const mounted = await mountExpense(ExpenseList, { path, locale });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  const strip = () => mounted.wrapper.getComponent(StatStrip);
  const prop = <T,>(name: string) => (table().props() as Record<string, unknown>)[name] as T;
  const query = () => mounted.router.currentRoute.value.query;
  const statusOptions = () => {
    const columns = prop<DataTableColumn<unknown>[]>('columns');
    const filter = columns.find((column) => column.key === 'status')?.filter as { options: { value: string; label: string }[] };
    return filter.options.map((option) => [option.value, option.label]);
  };
  return { ...mounted, table, prop, strip, query, statusOptions };
}

describe('ExpenseList figures', () => {
  onListDay();

  it('add up the list with its search, filters and period, never its status, order or page', async () => {
    const s = await setup('/expense/expenses?status=to_review&search=luz&paid=false');
    expect(s.params('expense.expense.totals')).toEqual([{ search: 'luz', paid: false, date_from: '2026-12-01', date_to: '2026-12-31' }]);
  });

  it('add up every date with «All dates»', async () => {
    const s = await setup('/expense/expenses?period=all');
    expect(s.params('expense.expense.totals')).toEqual([{}]);
  });

  it('pressing «Pending payment» shows what is still to pay, and pressing it again every status', async () => {
    const s = await setup('/expense/expenses?kind=invoice');
    s.strip().vm.$emit('pick', 'unpaid');
    await flush();
    expect(s.query()).toMatchObject({ status: 'unpaid', kind: 'invoice' });
    expect(s.params('expense.expense.list')).toContainEqual(expect.objectContaining({ status: 'unpaid', kind: 'invoice' }));
    expect([s.strip().props('picked'), s.prop('filters')]).toEqual(['unpaid', { status: 'unpaid', kind: 'invoice' }]);
    s.strip().vm.$emit('pick', null);
    await flush();
    expect([s.query().status, s.query().kind]).toEqual([undefined, 'invoice']);
  });

  it('pressing «Spent» shows the confirmed expenses, which it adds up', async () => {
    const s = await setup('/expense/expenses?status=overdue');
    s.strip().vm.$emit('pick', 'spent');
    await flush();
    expect([s.query().status, s.strip().props('picked')]).toEqual(['confirmed', 'spent']);
  });

  it('the status filter offers what is still to pay and what is overdue, and reads them from the address', async () => {
    const s = await setup('/expense/expenses?status=overdue&period=all');
    expect(s.statusOptions()).toEqual([
      ['reading', 'Reading'],
      ['to_review', 'To review'],
      ['confirmed', 'Confirmed'],
      ['unpaid', 'Pending payment'],
      ['overdue', 'Overdue'],
    ]);
    expect(s.prop('filters')).toEqual({ status: 'overdue' });
    expect(s.params('expense.expense.list')).toContainEqual(expect.objectContaining({ status: 'overdue' }));
    expect(s.strip().props('picked')).toBe('overdue');
  });

  it('names those statuses in Spanish as the figures do', async () => {
    const s = await setup('/expense/expenses', 'es');
    expect(s.statusOptions().slice(3)).toEqual([
      ['unpaid', 'Pendiente de pagar'],
      ['overdue', 'Vencido'],
    ]);
  });
});
