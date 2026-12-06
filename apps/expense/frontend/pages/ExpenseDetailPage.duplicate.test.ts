import { describe, expect, it, vi } from 'vitest';

const confirmQuestion = vi.fn();
vi.mock('@erplora/ui/components', async (original) => ({
  ...await original<typeof import('@erplora/ui/components')>(),
  useConfirm: () => ({ confirm: confirmQuestion }),
}));

import { expenseDetail, expensePage } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

async function setup() {
  const mounted = await mountExpense(ExpenseDetailPage, {
    path: '/expense/expenses/e1', props: { id: 'e1' }, stubs: { ExpenseDocument: true },
  });
  await mounted.live();
  await mounted.result('expense.expense.get', expenseDetail({ possible_duplicate: true }), { id: 'e1' });
  await mounted.result('expense.expense.list', expensePage(), { status: 'to_review', limit: 100, offset: 0 });
  return mounted;
}

describe('ExpenseDetailPage duplicate confirmation', () => {
  it('asks whether it is another invoice after a 409 and resends with other_invoice', async () => {
    confirmQuestion.mockResolvedValue(true);
    const s = await setup();
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail()],
      '/api/expense/expenses/confirm': [
        409,
        { error: { code: 'expense.possible_duplicate', message: 'Possible duplicate' } },
      ],
    });
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(confirmQuestion).toHaveBeenCalledWith(expect.objectContaining({ title: 'Is this a different invoice?' }));
    expect(s.sent().filter((call) => call.path === '/api/expense/expenses/confirm').at(-1)?.body).toEqual({ id: 'e1', other_invoice: true });
  });

  it('never confirms as another invoice when the person declines', async () => {
    confirmQuestion.mockResolvedValue(false);
    const s = await setup();
    s.answerBy({
      '/api/expense/expenses/update': [200, expenseDetail()],
      '/api/expense/expenses/confirm': [409, { error: { code: 'expense.possible_duplicate', message: 'Possible duplicate' } }],
    });
    await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
    await flush();
    expect(s.sent().filter((call) => call.path === '/api/expense/expenses/confirm')).toHaveLength(1);
  });
});
