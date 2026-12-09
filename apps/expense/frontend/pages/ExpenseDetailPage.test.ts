import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseDetailPage from './ExpenseDetailPage.vue';

describe('ExpenseDetailPage', () => {
  it('loads the expense named by the route inside the app frame', async () => {
    const mounted = await mountExpense(ExpenseDetailPage, {
      path: '/expense/expenses/e1',
      props: { id: 'e1' },
    });
    await flush();
    expect(mounted.params('expense.expense.get')).toEqual([{ id: 'e1' }]);
    expect(mounted.wrapper.getComponent(AppPage).props('backHref')).toBe('/expense/expenses');
  });
});

describe('ExpenseDetailPage: paid in the bank', () => {
  async function shown(detail: ReturnType<typeof expenseDetail>) {
    const mounted = await mountExpense(ExpenseDetailPage, { path: `/expense/expenses/${detail.id}`, props: { id: detail.id } });
    await mounted.live();
    await mounted.result('expense.expense.get', detail, { id: detail.id });
    await flush();
    return mounted;
  }

  it('says the payment was seen in the bank statement, with the charge', async () => {
    const mounted = await shown(expenseDetail({ paid: true, bank_charge: { date: '2026-10-03', description: 'RECIBO IBERDROLA' } }));
    expect(mounted.wrapper.get('[data-testid="expense-paid-in-bank"]').text()).toBe('Payment seen in the statement: 10/3/2026 · RECIBO IBERDROLA');
  });

  it('says nothing of the bank without a charge', async () => {
    const mounted = await shown(expenseDetail({ paid: true }));
    expect(mounted.wrapper.find('[data-testid="expense-paid-in-bank"]').exists()).toBe(false);
  });
});
