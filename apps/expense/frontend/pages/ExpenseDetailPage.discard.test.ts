import { describe, expect, it, vi } from 'vitest';

import { expenseDetail, expensePage } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

const mocks = vi.hoisted(() => ({ confirm: vi.fn(async () => true) }));
vi.mock('@erplora/ui/components', async (importOriginal) =>
  (await import('../../../../base/frontend/__tests__/confirm')).componentsConfirmingWith(importOriginal, mocks.confirm),
);

describe('ExpenseDetailPage discard', () => {
  it('goes back to the list of expenses once the expense is discarded', async () => {
    const detail = expenseDetail();
    const mounted = await mountExpense(ExpenseDetailPage, {
      path: `/expense/expenses/${detail.id}`, props: { id: detail.id }, stubs: { ExpenseDocument: true },
    });
    await mounted.live();
    await mounted.result('expense.expense.get', detail, { id: detail.id });
    await mounted.result('expense.expense.list', expensePage({ rows: [], total: 0 }), { status: 'to_review', limit: 100, offset: 0 });
    mounted.answerBy({ '/api/expense/expenses/discard': [200, { id: detail.id }] });
    await mounted.wrapper.get('[data-testid="expense-discard"]').trigger('click');
    await flush();
    expect(mocks.confirm).toHaveBeenCalledOnce();
    expect(mounted.sent()).toContainEqual(expect.objectContaining({ method: 'POST', path: '/api/expense/expenses/discard', body: { id: detail.id } }));
    expect(mounted.router.currentRoute.value.path).toBe('/expense/expenses');
  });
});
