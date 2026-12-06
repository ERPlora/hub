import { DataTable, EmptyState, StatusPill } from '@erplora/ui/components';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { balance, expenseDetail, expensePage, expenseRow } from '../__tests__/fixtures';
import { ACCOUNTANT, errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';
import ExpenseUpload from './ExpenseUpload.vue';

async function setup(options: { path?: string; session?: typeof ACCOUNTANT } = {}) {
  const mounted = await mountExpense(ExpenseList, { path: options.path ?? '/expense', session: options.session });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  const props = () => table().props() as Record<string, unknown>;
  const prop = <T = unknown>(name: string) => props()[name] as T;
  return { ...mounted, table, props, prop };
}

async function showRows(mounted: Awaited<ReturnType<typeof setup>>, rows = [expenseRow()]): Promise<void> {
  await mounted.answer(200, expenseDetail());
  await mounted.result('expense.expense.list', expensePage({ rows }), { date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
  await mounted.result('expense.expense.list', expensePage({ rows: [], total: 1 }), { status: 'to_review' });
  await mounted.result('expense.balance.summary', balance());
  await flush();
}

describe('ExpenseList', () => {
  it('follows a server-side paginated table and shows the review and balance summaries', async () => {
    const s = await setup();
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
    expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('December 2026');
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'to_review', limit: 1, offset: 0 });
    expect(s.params('expense.balance.summary')).toEqual([{ period: 'this_month' }]);
    expect(s.props()).toMatchObject({ serverSide: true, searchable: true, rowClickable: true, pageSize: 50, views: ['table', 'cards'] });
    expect(s.prop<{ key: string }[]>('filterFields').map((field) => field.key)).not.toContain('issue_date');
    expect(s.prop('loading')).toBe(true);
  });

  it('paints register, supplier, number, date, base, VAT, total, status and payment', async () => {
    const s = await setup();
    await showRows(s);
    expect(s.prop<{ key: string }[]>('columns').map((column) => column.key)).toEqual([
      'registry', 'supplier_name', 'number', 'issue_date', 'base', 'vat', 'total', 'status', 'paid',
    ]);
    expect(s.prop<{ key: string; align?: string }[]>('columns').filter((column) => ['base', 'vat', 'total'].includes(column.key)).map((column) => column.align)).toEqual(['right', 'right', 'right']);
    expect(s.prop<{ key: string; priority?: string }[]>('columns').filter((column) => ['number', 'base', 'vat'].includes(column.key)).every((column) => column.priority === 'low')).toBe(true);
    expect(Object.fromEntries(s.prop<{ key: string; width?: string }[]>('columns').map((column) => [column.key, column.width]))).toMatchObject({
      supplier_name: 'minmax(12rem, 1.4fr)', number: 'minmax(7rem, 1fr)', status: 'minmax(6.5rem, 1fr)', paid: 'minmax(6rem, 1fr)',
      registry: 'minmax(4.5rem, 1fr)', issue_date: 'minmax(4.5rem, 1fr)', base: 'minmax(4.5rem, 1fr)', vat: 'minmax(4.5rem, 1fr)', total: 'minmax(5.5rem, 1fr)',
    });
    expect(s.wrapper.get('.data-table__identity-title').text()).toBe('Iberdrola');
    expect(s.wrapper.get('[data-testid="expense-number"]').classes()).toContain('expense-list__wrap');
    expect(s.prop('searchPlaceholder')).toBe('Search expenses');
    expect(s.wrapper.get('[data-testid="expense-registry"]').text()).toBe('—');
    expect(s.wrapper.get('[data-testid="expense-base"]').text()).toBe('€100.00');
    expect(s.wrapper.get('[data-testid="expense-vat"]').text()).toBe('€21.00');
    expect(s.wrapper.get('[data-testid="expense-total"]').text()).toBe('€121.00');
    expect(s.wrapper.getComponent(StatusPill).props('label')).toBe('To review');
  });

  it('opens a row and marks an unpaid expense as paid', async () => {
    const s = await setup();
    await showRows(s);
    await s.table().vm.$emit('rowClick', expenseRow());
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e1');
    await s.table().vm.$emit('action', { actionId: 'paid', row: expenseRow() });
    await flush();
    expect(s.sent()).toContainEqual(expect.objectContaining({ method: 'POST', path: '/api/expense/expenses/mark_paid', body: { id: 'e1' } }));
  });

  it('filters on the server from the address and resets the page', async () => {
    const s = await setup({ path: '/expense?status=to_review' });
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'to_review', date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
    s.table().vm.$emit('filtersChange', { status: 'confirmed', paid: 'false', kind: 'invoice', category: 'supplies', date_from: '2026-12-01', date_to: '2026-12-31' });
    await flush();
    expect(s.router.currentRoute.value.query).toMatchObject({ status: 'confirmed', paid: 'false', kind: 'invoice', category: 'supplies', date_from: '2026-12-01', date_to: '2026-12-31' });
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'confirmed', paid: false, kind: 'invoice', category: 'supplies', date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
  });

  it('moves the selected period and filters the list by issue date', async () => {
    const s = await setup({ path: '/expense?period=2026-Q2&date_from=2026-04-01&date_to=2026-06-30' });
    expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('Q2 2026');
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-04-01', date_to: '2026-06-30', limit: 50, offset: 0 });
    await s.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.query).toMatchObject({ period: '2026-Q1', date_from: '2026-01-01', date_to: '2026-03-31' });
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-01-01', date_to: '2026-03-31', limit: 50, offset: 0 });
  });

  it('searches on the server from the first page', async () => {
    const s = await setup();
    s.table().vm.$emit('update:search', '  Iberdrola  ');
    await flush();
    expect(s.params('expense.expense.list')).toContainEqual({ search: 'Iberdrola', date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
  });

  it('shows dashes rather than zero base or VAT while a document is being read', async () => {
    const s = await setup();
    await showRows(s, [expenseRow({ status: 'reading' })]);
    expect(s.wrapper.get('[data-testid="expense-base"]').text()).toBe('—');
    expect(s.wrapper.get('[data-testid="expense-vat"]').text()).toBe('—');
  });

  it('names a document by its file until its supplier is known', async () => {
    const s = await setup();
    await showRows(s, [expenseRow({ status: 'reading', supplier_name: '', file_name: 'scan-0457.pdf' })]);
    expect(s.wrapper.get('.data-table__identity-title').text()).toBe('scan-0457.pdf');
  });

  it('distinguishes an empty period, an empty business and a list emptied by filters', async () => {
    const s = await setup();
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
    expect(s.wrapper.getComponent(EmptyState).props()).toMatchObject({ heading: 'No expenses in this period', message: 'Upload a PDF or image, or take a photo.' });
    await s.router.replace('/expense?period=all');
    await s.reopen();
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { limit: 50, offset: 0 });
    expect(s.wrapper.getComponent(EmptyState).props('heading')).toBe('No expenses yet');
    await s.router.replace('/expense?status=to_review&period=all');
    await s.reopen();
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review', limit: 50, offset: 0 });
    expect(s.wrapper.getComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('lists every date when all dates are chosen and goes back to a period from the picker', async () => {
    const s = await setup({ path: '/expense?status=to_review&period=all' });
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'to_review', limit: 50, offset: 0 });
    expect(s.wrapper.find('[data-testid="expense-period-current"]').exists()).toBe(false);
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'month' } });
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: 'to_review', period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31' });
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'all' } });
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: 'to_review', period: 'all' });
  });

  it('shows every date before uploading so the new documents stay in sight', async () => {
    const s = await setup({ path: '/expense?status=confirmed' });
    s.answer(200, { expense: expenseDetail({ status: 'reading', issue_date: null }), existing: false });
    s.wrapper.getComponent(ExpenseUpload).vm.$emit('files', [new File(['%PDF-1.4'], 'old.pdf')]);
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ period: 'all' });
    expect(s.params('expense.expense.list')).toContainEqual({ limit: 50, offset: 0 });
    expect(s.sent()).toContainEqual(expect.objectContaining({ path: '/api/expense/expenses/upload' }));
  });

  it('names the base and VAT it could not load and retries them', async () => {
    const s = await setup();
    s.answer(500, { error: { code: 'expense.boom', message: 'Boom' } });
    await s.result('expense.expense.list', expensePage(), { date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
    await flush();
    expect(s.wrapper.text()).toContain('The base and VAT could not be loaded');
  });

  it('shows a load failure with its reason and retries the live query', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.expense.list', { date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 }), 'expense.boom'));
    await flush();
    expect(s.prop('error')).toBe('msg expense.boom');
    const reconnect = vi.spyOn(s.client.stream, 'reconnect');
    await s.table().vm.$emit('retry');
    expect(reconnect).toHaveBeenCalledOnce();
  });

  it('does not offer writes to a read-only person', async () => {
    const s = await setup({ session: ACCOUNTANT });
    await showRows(s);
    expect(s.wrapper.find('[data-testid="expense-upload"]').exists()).toBe(false);
    expect(s.prop('actions')).toEqual([]);
  });
});
