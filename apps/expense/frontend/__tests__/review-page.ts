import type { Router } from 'vue-router';

import ExpenseDetailPage from '../pages/ExpenseDetailPage.vue';
import { expenseDetail, expensePage, expenseRow } from './fixtures';
import { mountExpense } from './mount-expense';

export async function openReview(detail = expenseDetail(), queue = [expenseRow()], router?: Router) {
  const mounted = await mountExpense(ExpenseDetailPage, {
    path: `/expense/expenses/${detail.id}`,
    props: { id: detail.id },
    stubs: { ExpenseDocument: true },
    router,
  });
  await mounted.live();
  await mounted.result('expense.expense.get', detail, { id: detail.id });
  await mounted.result('expense.expense.list', expensePage({ rows: queue, total: queue.length }), { status: 'to_review', limit: 100, offset: 0 });
  return mounted;
}
