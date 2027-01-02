import { DataTable } from '@erplora/ui/components';
import { columnHeaders, downloadList, listQueryOf, offeredRowActions, pressRowAction, provideListTools } from '@erplora/ui/testing/data-table';
import { describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(), success: vi.fn() }));
vi.mock('@erplora/ui/components', async (original) => ({
  ...await original<typeof import('@erplora/ui/components')>(),
  useConfirm: () => ({ confirm: mocks.confirm }),
}));
vi.mock('@erplora/ui/shell', async (original) => ({
  ...await original<typeof import('@erplora/ui/shell')>(),
  toastSuccess: mocks.success,
}));

import { BANK_OWNER, business, flush, mountExpense, OWNER } from '../__tests__/mount-expense';
import type { StatementOut } from '../../../../frontend/generated/operation-types/expense';
import BankStatementList from './BankStatementList.vue';

const STATEMENT: StatementOut = {
  id: 's1', file_name: 'october.xlsx', status: 'read', reading_failure: '', charges_read: 42, period_from: '2026-10-01', period_to: '2026-10-31',
  created_at: '2026-11-02T09:00:00Z',
};
const PAGE = { rows: [STATEMENT], total: 1, limit: 50, offset: 0 };

async function setup(session = BANK_OWNER) {
  const mounted = await mountExpense(BankStatementList, { session, provide: provideListTools({ exportList: vi.fn(async () => undefined) }) });
  await mounted.live();
  const table = () => mounted.wrapper.findComponent(DataTable as unknown as Component);
  return { ...mounted, table };
}

describe('BankStatementList', () => {
  it('lists the statements, last first, with their period and charges', async () => {
    const s = await setup();
    expect(s.params('expense.statement.list')).toEqual([{ sort: 'created_at', dir: 'desc', limit: 50, offset: 0 }]);
    await s.result('expense.statement.list', PAGE);
    expect(columnHeaders(s.wrapper)).toEqual(['Name', 'Uploaded', 'Period', 'Charges', 'Status']);
    expect(s.wrapper.text()).toContain('october.xlsx');
    expect(s.wrapper.text()).toContain('42');
  });

  it('says the day a statement was uploaded in the business, also past midnight (hub#3967)', async () => {
    const s = await setup();
    await s.result('base.business.get', business());
    await s.result('expense.statement.list', { ...PAGE, rows: [{ ...STATEMENT, created_at: '2026-11-30T23:24:00Z' }] });
    expect(s.wrapper.text()).toContain('12/1/2026');
  });

  it('downloads the statements in the order the list has set, never the page', async () => {
    const s = await setup();
    expect(listQueryOf(s.wrapper)).toEqual({ operation: 'expense.statement.list', params: { sort: 'created_at', dir: 'desc' } });
  });

  it('writes the last day of the period, which «Period» paints after the first, in a column of its own (hub#4939)', async () => {
    const s = await setup();
    await s.result('expense.statement.list', PAGE);
    const request = await downloadList(s.wrapper, 'xlsx');
    expect(request.columns.map((column) => [column.key, column.label]).slice(2, 4)).toEqual([
      ['period_from', 'Period'],
      ['period_to', 'End date'],
    ]);
    expect(columnHeaders(s.wrapper)).not.toContain('End date');
  });

  it('says how each statement was read, and why one was not', async () => {
    const s = await setup();
    const unread = { ...STATEMENT, id: 's2', file_name: 'november.pdf', status: 'not_read' as const, reading_failure: 'cut' as const };
    await s.result('expense.statement.list', { rows: [STATEMENT, unread], total: 2, limit: 50, offset: 0 });
    expect(s.wrapper.text()).toContain('Read');
    expect(s.wrapper.text()).toContain('Not read');
    expect(s.wrapper.text()).toContain('the reading came back cut short');
  });

  it('writes why a statement was not read, which «Status» paints under «Not read», in a column of its own (hub#4939)', async () => {
    const s = await setup();
    await s.result('expense.statement.list', PAGE);
    const request = await downloadList(s.wrapper, 'xlsx');
    const why = request.columns.at(-1);
    expect([why?.key, why?.label]).toEqual(['reading_failure', 'Why it was not read']);
    expect(why?.options).toEqual({
      quota: "the assistant's messages of the month are used up",
      unsupported: 'the file cannot be read',
      too_large: 'the file is too large to read',
      unreadable: 'the statement could not be read',
      unavailable: 'the assistant did not answer',
      cut: 'the reading came back cut short; upload it in parts or in Excel',
      empty: 'no charges were found in it',
    });
    expect(columnHeaders(s.wrapper)).not.toContain('Why it was not read');
  });

  it('opens the charges of a statement', async () => {
    const s = await setup();
    await s.result('expense.statement.list', PAGE);
    s.table().vm.$emit('rowClick', STATEMENT);
    expect(s.wrapper.emitted('open')).toEqual([['s1']]);
  });

  it('deletes a statement once the person confirms', async () => {
    const s = await setup();
    s.answer(200, { id: 's1' });
    await s.result('expense.statement.list', PAGE);
    mocks.confirm.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
    await pressRowAction(s.wrapper, 's1', 'delete');
    await flush();
    expect(s.sent()).toEqual([]);
    await pressRowAction(s.wrapper, 's1', 'delete');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledWith(expect.objectContaining({ title: 'Delete this statement and its charges?' }));
    expect(s.sent().map((call) => [call.path, call.body])).toEqual([['/api/expense/bank/statements/delete', { id: 's1' }]]);
    expect(mocks.success).toHaveBeenCalledWith('Statement deleted.');
  });

  it('says when no statement was uploaded yet', async () => {
    const s = await setup();
    await s.result('expense.statement.list', { rows: [], total: 0, limit: 50, offset: 0 });
    expect(s.wrapper.text()).toContain('You have not uploaded any statement yet');
  });

  it('offers no delete to whoever only sees the bank', async () => {
    const s = await setup({ ...OWNER, permissions: ['expense.view_bank'] });
    await s.result('expense.statement.list', PAGE);
    expect(offeredRowActions(s.wrapper, 's1')).toEqual([]);
  });
});
