// ExpenseList (EXPENSE-F01): its table takes the invoices dragged from the computer, says so in the app's words, and
// what is dropped uploads as the upload button does.
import { DataTable } from '@erplora/ui/components';
import { describe, expect, it } from 'vitest';
import type { Component } from 'vue';

import { expenseDetail } from '../__tests__/fixtures';
import { ACCOUNTANT, flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseList from './ExpenseList.vue';

const UPLOAD = '/api/expense/expenses/upload';

async function setup(session?: typeof ACCOUNTANT) {
  const mounted = await mountExpense(ExpenseList, {
    path: '/expense/expenses?status=confirmed',
    session,
    answers: { [UPLOAD]: [200, { expense: expenseDetail({ status: 'reading', issue_date: null }), existing: false }] },
  });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  const prop = (name: string) => (table().props() as Record<string, unknown>)[name];
  return { ...mounted, table, prop };
}

describe('ExpenseList, files dropped on its table', () => {
  it('lets its table take them, saying what it takes in the app’s words', async () => {
    const s = await setup();
    expect(s.prop('fileDrop')).toBe(true);
    expect(s.prop('labels')).toMatchObject({
      fileDrop: 'Drop your invoices and receipts here',
      fileDropHint: 'PDF or images, up to 25 MB each',
    });
  });

  it('uploads every file dropped, one after another, with every date in sight', async () => {
    const s = await setup();
    const files = [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' }), new File(['%PDF-1.4'], 'ticket.pdf', { type: 'application/pdf' })];
    s.table().vm.$emit('filesDrop', files);
    await flush();
    await flush();
    expect(s.router.currentRoute.value.path).toBe('/expense/expenses');
    expect(s.router.currentRoute.value.query).toEqual({ period: 'all' });
    const uploads = s.sent().filter((call) => call.path === UPLOAD).map((call) => (call.body as { name: string }).name);
    expect(uploads).toEqual(['bill.pdf', 'ticket.pdf']);
  });

  it('opens the review of a single file dropped, once it is kept', async () => {
    const s = await setup();
    s.table().vm.$emit('filesDrop', [new File(['%PDF-1.4'], 'bill.pdf', { type: 'application/pdf' })]);
    await flush();
    await flush();
    expect(s.router.currentRoute.value.path).toBe(`/expense/expenses/${expenseDetail().id}`);
  });

  it('does not let a person who may not upload drop anything', async () => {
    const s = await setup(ACCOUNTANT);
    expect(s.prop('fileDrop')).toBe(false);
  });
});
