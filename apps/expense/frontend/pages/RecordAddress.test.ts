// Expenses (EXPENSE-F04, F11): an expense is its own page, with «Copy link» in the bar for whoever sees it; a supplier
// opens in its window over Suppliers at an address of its own (`open=<id>&modal=record`), read by its id when the list
// does not show it.
import { CopyLinkButton, DataTable } from '@erplora/ui/components';
import { AppPage, toastError } from '@erplora/ui/shell';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Component } from 'vue';

import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { ACCOUNTANT, flush, type MountOptions, mountExpense } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';
import SupplierFormModal from '../components/SupplierFormModal.vue';
import type { SupplierDetailOut, SupplierListRow } from '../../../../frontend/generated/operation-types/expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';
import SuppliersPage from './SuppliersPage.vue';
import { itOpensItsRecordAtItsAddress } from '../../../../frontend/testing/record-window';

type Supplier = Omit<SupplierListRow, 'field_values'> & Partial<Pick<SupplierListRow, 'field_values'> & Pick<SupplierDetailOut, 'custom_fields'>>;

afterEach(() => {
  document.body.innerHTML = '';
});

const supplier = (id: string, name: string, taxId: string): Supplier => ({
  id, name, tax_id: taxId, expense_count: 2, created_at: '2026-01-01T00:00:00Z', updated_at: '2026-01-01T00:00:00Z',
});
const SUPPLIERS = [supplier('s1', 'Iberdrola', 'A95758389'), supplier('s2', 'Makro', 'A28647451')];
const DETAIL = '/api/expense/suppliers/detail';

async function suppliers(options: MountOptions = {}) {
  const m = await mountExpense(SuppliersPage, { path: '/expense/suppliers', ...options });
  await m.live();
  await m.result('expense.supplier.list', { rows: SUPPLIERS, total: SUPPLIERS.length, limit: 50, offset: 0 });
  return m;
}

describe('Suppliers: the supplier open in its window has its own address', () => {
  itOpensItsRecordAtItsAddress<Supplier>({
    mount: suppliers,
    rows: SUPPLIERS,
    elsewhere: supplier('s9', 'Endesa', 'A81948077'),
    detail: DETAIL,
    link: (id) => `/expense/suppliers?open=${id}&modal=record`,
    window: SupplierFormModal,
    prop: 'supplier',
    reader: ACCOUNTANT,
    create: null,
  });

  it('the link of a supplier that is gone says why, opens nothing and leaves the list', async () => {
    const gone = { error: { code: 'not_found', message: 'This supplier no longer exists.' } };
    const m = await suppliers({ path: '/expense/suppliers?open=s9&modal=record', answers: { [DETAIL]: [404, gone] } });
    const table = m.wrapper.findComponent(DataTable as unknown as Component);
    expect([(table.props() as Record<string, unknown>).record, m.wrapper.findComponent(SupplierFormModal).props('open')]).toEqual([null, false]);
    expect(vi.mocked(toastError)).toHaveBeenCalledWith('This supplier no longer exists.');
  });
});

const copyLink = (m: Awaited<ReturnType<typeof mountExpense>>) => m.wrapper.findComponent(AppPage).findComponent(CopyLinkButton);

describe('ExpenseDetailPage: the expense at its own address', () => {
  it('«Copy link» is in the bar once the expense to review is on screen', async () => {
    const m = await openReview();
    expect(copyLink(m).attributes('data-testid')).toBe('expense-copy-link');
  });

  it('whoever only looks has it too, once the expense is on screen, and none of the actions that change it', async () => {
    const detail = expenseDetail({ status: 'confirmed', paid: false });
    const m = await mountExpense(ExpenseDetailPage, {
      path: `/expense/expenses/${detail.id}`, props: { id: detail.id }, session: ACCOUNTANT, stubs: { ExpenseDocument: true },
    });
    await m.live();
    expect(copyLink(m).exists()).toBe(false);
    await m.result('expense.expense.get', detail, { id: detail.id });
    await m.result('expense.expense.list', { rows: [expenseRow()], total: 1, limit: 100, offset: 0 }, { status: 'to_review' });
    expect(copyLink(m).attributes('data-testid')).toBe('expense-copy-link');
    expect([m.find('expense-edit').exists(), m.find('expense-mark-paid').exists()]).toEqual([false, false]);
  });

  it('the end of the review queue is no expense: no «Copy link»', async () => {
    const m = await openReview();
    m.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail()],
      '/api/expense/expenses/confirm': [200, expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 })],
    });
    await m.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect([m.find('expense-review-complete').exists(), copyLink(m).exists()]).toEqual([true, false]);
  });
});
