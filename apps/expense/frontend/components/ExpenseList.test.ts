import { DataTable, type DataTableColumn, EmptyState, StatusPill } from '@erplora/ui/components';
import { columnHeaders, openRow, resize } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { layOutPhone, measureWords, PHONE_BOX_PX } from '../../../../frontend/testing/table-box';
import { expenseDetail, expensePage, expenseRow } from '../__tests__/fixtures';
import { ACCOUNTANT, errorFrame, flush, mountExpense, subId } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';
import ExpenseUpload from './ExpenseUpload.vue';

async function setup(options: { path?: string; session?: typeof ACCOUNTANT; locale?: 'en' | 'es' } = {}) {
  const mounted = await mountExpense(ExpenseList, { path: options.path ?? '/expense/expenses', session: options.session, locale: options.locale });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  const props = () => table().props() as Record<string, unknown>;
  const prop = <T = unknown>(name: string) => props()[name] as T;
  return { ...mounted, table, props, prop };
}

async function showRows(mounted: Awaited<ReturnType<typeof setup>>, rows = [expenseRow()]): Promise<void> {
  await mounted.result('expense.expense.list', expensePage({ rows }), { date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
  await flush();
}

describe('ExpenseList', () => {
  it('follows a server-side paginated table, without the balance above it', async () => {
    const s = await setup();
    expect(s.params('expense.expense.list')).toEqual([{ date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('December 2026');
    expect(s.params('expense.balance.summary')).toEqual([]);
    expect(s.wrapper.find('[data-testid="expense-stats"]').exists()).toBe(false);
    expect(s.props()).toMatchObject({ serverSide: true, searchable: true, rowClickable: true, pageSize: 50 });
    expect(s.prop<{ key: string }[]>('filterFields').map((field) => field.key)).not.toContain('issue_date');
    expect(s.prop('loading')).toBe(true);
  });

  it('left open past midnight on the business’s clock, the month in course moves to the new one by itself', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setInterval', 'clearInterval'] });
    try {
      vi.setSystemTime(new Date('2026-12-31T22:59:30Z')); // 23:59:30 in Madrid
      const s = await setup();
      expect(s.params('expense.expense.list')).toEqual([expect.objectContaining({ date_from: '2026-12-01', date_to: '2026-12-31' })]);
      vi.advanceTimersByTime(60_000);
      await flush();
      await s.reopen();
      expect(s.params('expense.expense.list')).toEqual([expect.objectContaining({ date_from: '2027-01-01', date_to: '2027-01-31' })]);
      expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('January 2027');
    } finally {
      vi.useRealTimers();
    }
  });

  it('paints supplier, register, number, date, base, VAT, total, status and payment, the supplier naming the row', async () => {
    const s = await setup();
    await showRows(s);
    expect(s.prop<{ key: string; exportOnly?: boolean }[]>('columns').filter((column) => !column.exportOnly).map((column) => column.key)).toEqual([
      'supplier_name', 'registry', 'number', 'issue_date', 'base', 'vat', 'total', 'status', 'paid',
    ]);
    expect(s.prop<{ key: string; align?: string }[]>('columns').filter((column) => ['base', 'vat', 'total'].includes(column.key)).map((column) => column.align)).toEqual(['right', 'right', 'right']);
    expect(s.wrapper.get('.data-table__identity-title').text()).toBe('Iberdrola');
    expect(s.wrapper.get('[data-testid="expense-number"]').classes()).toContain('expense-list__wrap');
    expect(s.prop('searchPlaceholder')).toBe('Search expenses');
    expect(s.wrapper.get('[data-testid="expense-registry"]').text()).toBe('—');
    expect(s.wrapper.get('[data-testid="expense-base"]').text()).toBe('€100.00');
    expect(s.wrapper.get('[data-testid="expense-vat"]').text()).toBe('€21.00');
    expect(s.wrapper.get('[data-testid="expense-total"]').text()).toBe('€121.00');
    expect(s.wrapper.get('[data-testid="expense-table-row"] [data-column="issue_date"]').text()).toBe('Dec 3, 2026');
    expect(s.sent().filter((call) => call.path === '/api/expense/expenses/detail')).toEqual([]);
    expect(s.wrapper.getComponent(StatusPill).props('label')).toBe('To review');
  });

  it('paints the register entry as the server writes it', async () => {
    const s = await setup();
    await showRows(s, [expenseRow({ status: 'confirmed', registry_year: 2026, registry_number: 3, registry: '2026-3' })]);
    expect(s.wrapper.get('[data-testid="expense-registry"]').text()).toBe('2026-3');
  });

  it('on a phone keeps the supplier and the total; the rest waits under the row, and a wider box adds the status', async () => {
    layOutPhone();
    const s = await setup();
    await showRows(s);
    expect(columnHeaders(s.wrapper)).toEqual(['Supplier', 'Total']);
    expect(Object.keys(await openRow(s.wrapper, expenseRow().id))).toEqual(['Register', 'Number', 'Date', 'Base', 'VAT', 'Status', 'Payment']);
    await resize(PHONE_BOX_PX + 120);
    expect(columnHeaders(s.wrapper), 'one column more: the status').toEqual(['Supplier', 'Total', 'Status']);
  });

  it.each([390, 375, 360])('on a phone %i px wide keeps the total beside a name of one long word, as a document still named by its file', async (windowPx) => {
    layOutPhone(windowPx);
    measureWords();
    const s = await setup();
    const file = 'IMG_20261209_204133_ticket.jpg';
    await showRows(s, [expenseRow(), expenseRow({ id: 'e2', supplier_name: '', title: file, file_name: file })]);
    expect(columnHeaders(s.wrapper)).toEqual(['Supplier', 'Total']);
  });

  it('reads the payment as «Pagada» or «Pendiente» under a «Pago» column, and filters by those two states', async () => {
    const s = await setup({ locale: 'es' });
    await showRows(s, [
      expenseRow({ id: 'e1', status: 'confirmed', paid: true }),
      expenseRow({ id: 'e2', status: 'confirmed', paid: false }),
    ]);
    const payment = s.prop<DataTableColumn[]>('columns').find((column) => column.key === 'paid');
    expect(payment?.label).toBe('Pago');
    expect(payment?.filter).toEqual({ type: 'select', options: [{ value: 'true', label: 'Pagada' }, { value: 'false', label: 'Pendiente' }] });
    const cells = s.wrapper.findAll('[data-testid="expense-table-row"] [data-column="paid"]');
    expect(cells.map((cell) => cell.findComponent(StatusPill).props('label'))).toEqual(['Pagada', 'Pendiente']);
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
    const s = await setup({ path: '/expense/expenses?status=to_review' });
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'to_review', date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    // The table keeps its filters in the address (`route-query`); the list reads them from there.
    await s.router.replace({ query: { ...s.router.currentRoute.value.query, status: 'confirmed', paid: 'false', kind: 'invoice', category: 'supplies', date_from: '2026-12-01', date_to: '2026-12-31' } });
    await flush();
    expect(s.prop('filters')).toEqual({ status: 'confirmed', paid: 'false', kind: 'invoice', category: 'supplies' });
    expect(s.router.currentRoute.value.query).toMatchObject({ status: 'confirmed', paid: 'false', kind: 'invoice', category: 'supplies', date_from: '2026-12-01', date_to: '2026-12-31' });
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'confirmed', paid: false, kind: 'invoice', category: 'supplies', date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
  });

  it('moves the selected period and filters the list by issue date', async () => {
    const s = await setup({ path: '/expense/expenses?period=2026-Q2&date_from=2026-04-01&date_to=2026-06-30' });
    expect(s.wrapper.get('[data-testid="expense-period-current"]').text()).toBe('Q2 2026');
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-04-01', date_to: '2026-06-30', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    s.table().vm.$emit('pageChange', 2);
    await flush();
    await s.wrapper.get('[data-testid="expense-period-previous"]').trigger('click');
    await flush();
    expect(s.router.currentRoute.value.query).toMatchObject({ period: '2026-Q1', date_from: '2026-01-01', date_to: '2026-03-31' });
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-01-01', date_to: '2026-03-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
  });

  it('lists the dates chosen, read from the address too when they are no calendar period', async () => {
    const s = await setup({ path: '/expense/expenses?date_from=2026-03-10&date_to=2026-04-20' });
    expect((s.wrapper.get('[data-testid="expense-period-type"]').element as HTMLElement & { value?: string }).value).toBe('range');
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-03-10', date_to: '2026-04-20', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    await s.router.replace('/expense/expenses?period=2026-Q2&date_from=2026-04-01&date_to=2026-06-30');
    await flush();
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'range' } });
    await flush();
    expect(s.router.currentRoute.value.query).toMatchObject({ period: '2026-04-01/2026-06-30', date_from: '2026-04-01', date_to: '2026-06-30' });
    expect(s.wrapper.find('[data-testid="expense-period-previous"]').exists()).toBe(false);
  });

  it('sorts on the server by supplier, number, date, total, status or payment, from the first page', async () => {
    const s = await setup();
    const columns = (s.table().props() as Record<string, unknown>).columns as { key: string; sortable?: boolean }[];
    expect(columns.filter((c) => c.sortable).map((c) => c.key)).toEqual(['supplier_name', 'number', 'issue_date', 'total', 'status', 'paid']);
    expect(s.table().props()).toMatchObject({ sort: 'created_at', sortDir: 'desc' });
    s.table().vm.$emit('pageChange', 2);
    s.table().vm.$emit('sortChange', { sort: 'total', dir: 'desc' });
    await flush();
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-12-01', date_to: '2026-12-31', sort: 'total', dir: 'desc', limit: 50, offset: 0 });
    expect(s.table().props()).toMatchObject({ sort: 'total', sortDir: 'desc', page: 0 });
  });

  it('stays on the page the person moved to when the table writes it in the address', async () => {
    const s = await setup();
    s.table().vm.$emit('pageChange', 2);
    await s.router.replace({ query: { ...s.router.currentRoute.value.query, page: '3' } });
    await flush();
    expect(s.params('expense.expense.list')).toContainEqual({ date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 100 });
  });

  it('searches on the server from the first page', async () => {
    const s = await setup();
    s.table().vm.$emit('pageChange', 2);
    await flush();
    await s.router.replace({ query: { search: '  Iberdrola  ' } });
    await flush();
    expect(s.params('expense.expense.list')).toContainEqual({ search: 'Iberdrola', date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
  });

  it('on a phone the end of the list grows past 100 rows, in a live window per 100', async () => {
    const s = await setup();
    await showRows(s);
    for (let n = 0; n < 3; n += 1) s.table().vm.$emit('loadMore');
    await flush();
    const period = { date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc' };
    expect(s.params('expense.expense.list')).toEqual([
      { ...period, limit: 100, offset: 0 },
      { ...period, limit: 100, offset: 100 },
    ]);
  });

  it('shows dashes rather than zero base or VAT while a document is being read', async () => {
    const s = await setup();
    await showRows(s, [expenseRow({ status: 'reading' })]);
    expect(s.wrapper.get('[data-testid="expense-base"]').text()).toBe('—');
    expect(s.wrapper.get('[data-testid="expense-vat"]').text()).toBe('—');
  });

  it('says a dash for the date a document being read does not have yet', async () => {
    const s = await setup();
    await showRows(s, [expenseRow({ status: 'reading', issue_date: null })]);
    expect(s.wrapper.get('[data-testid="expense-table-row"] [data-column="issue_date"]').text()).toBe('—');
  });

  it('names a document by its file until its supplier is known', async () => {
    const s = await setup();
    await showRows(s, [expenseRow({ status: 'reading', supplier_name: '', file_name: 'scan-0457.pdf', title: 'scan-0457.pdf' })]);
    expect(s.wrapper.get('.data-table__identity-title').text()).toBe('scan-0457.pdf');
  });

  it('distinguishes an empty period, an empty business and a list emptied by filters', async () => {
    const s = await setup();
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { date_from: '2026-12-01', date_to: '2026-12-31', limit: 50, offset: 0 });
    expect(s.wrapper.getComponent(EmptyState).props()).toMatchObject({ heading: 'No expenses in this period', message: 'Drop a PDF or image here, or use the upload button.' });
    await s.router.replace('/expense/expenses?period=all');
    await s.reopen();
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { limit: 50, offset: 0 });
    expect(s.wrapper.getComponent(EmptyState).props('heading')).toBe('No expenses yet');
    await s.router.replace('/expense/expenses?status=to_review&period=all');
    await s.reopen();
    await s.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review', limit: 50, offset: 0 });
    expect(s.wrapper.getComponent(EmptyState).props('heading')).toBe('No results');
  });

  it('lists every date when all dates are chosen and goes back to a period from the picker', async () => {
    const s = await setup({ path: '/expense/expenses?status=to_review&period=all' });
    expect(s.params('expense.expense.list')).toContainEqual({ status: 'to_review', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    expect(s.wrapper.find('[data-testid="expense-period-current"]').exists()).toBe(false);
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'month' } });
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: 'to_review', period: '2026-12', date_from: '2026-12-01', date_to: '2026-12-31' });
    await s.wrapper.get('[data-testid="expense-period-type"]').trigger('ionChange', { detail: { value: 'all' } });
    await flush();
    expect(s.router.currentRoute.value.query).toEqual({ status: 'to_review', period: 'all' });
  });

  it('shows every date before uploading so the new documents stay in sight', async () => {
    const s = await setup({ path: '/expense/expenses?status=confirmed' });
    s.answer(200, { expense: expenseDetail({ status: 'reading', issue_date: null }), existing: false });
    s.wrapper.getComponent(ExpenseUpload).vm.$emit('files', [new File(['%PDF-1.4'], 'old.pdf'), new File(['%PDF-2.0'], 'older.pdf')]);
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses');
    expect(s.router.currentRoute.value.query).toEqual({ period: 'all' });
    expect(s.params('expense.expense.list')).toContainEqual({ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    expect(s.sent()).toContainEqual(expect.objectContaining({ path: '/api/expense/expenses/upload' }));
  });

  it('opens the review of a single file uploaded with the button, or with the camera, once it is kept', async () => {
    const s = await setup();
    s.answer(200, { expense: expenseDetail({ id: 'e7', status: 'reading', issue_date: null }), existing: false });
    s.wrapper.getComponent(ExpenseUpload).vm.$emit('files', [new File(['%PDF-1.4'], 'bill.pdf')]);
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses/e7');
  });

  it('stays where the person went while a single file was still uploading', async () => {
    const s = await setup();
    let answer: (response: Response) => void = () => undefined;
    s.net.onApi(() => new Promise<Response>((resolve) => { answer = resolve; }));
    s.wrapper.getComponent(ExpenseUpload).vm.$emit('files', [new File(['%PDF-1.4'], 'bill.pdf')]);
    await flush();
    await s.router.push('/expense/suppliers');
    answer(Response.json({ expense: expenseDetail({ id: 'e7', status: 'reading', issue_date: null }), existing: false }));
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/suppliers');
  });

  it('marks a read document with no invoice data and lists those alone, from the address', async () => {
    const s = await setup({ path: '/expense/expenses?no_data=true&period=all' });
    expect(s.params('expense.expense.list')).toEqual([{ no_data: true, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    expect(s.prop('filters')).toEqual({ no_data: 'true' });
    expect(s.prop<{ key: string; type: string }[]>('filterFields').find((field) => field.key === 'no_data')).toMatchObject({ type: 'boolean', label: 'No invoice data' });
    await s.result('expense.expense.list', expensePage({ rows: [expenseRow({ no_data: true }), expenseRow({ id: 'e2' })] }), { no_data: true, sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
    await flush();
    const pills = s.wrapper.findAllComponents(StatusPill).map((pill) => [pill.props('label'), pill.props('tone'), pill.props('icon')]);
    expect(pills.filter(([label]) => label === 'No invoice data')).toEqual([['No invoice data', 'warning', 'ion:warning-outline']]);
  });

  it('reads the no invoice data filter from the address with the others', async () => {
    const s = await setup();
    await s.router.replace({ query: { no_data: 'true' } });
    await flush();
    expect(s.prop('filters')).toEqual({ no_data: 'true' });
    expect(s.params('expense.expense.list')).toContainEqual({ no_data: true, date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 });
  });

  it('shows a load failure with its reason and retries the live query', async () => {
    const s = await setup();
    s.net.lastStream().push(errorFrame(subId(s.client, 'expense.expense.list', { date_from: '2026-12-01', date_to: '2026-12-31', sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }), 'expense.boom'));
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
