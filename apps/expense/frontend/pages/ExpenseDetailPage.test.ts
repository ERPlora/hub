import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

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
