// Ionic's router outlet keeps the review of an expense mounted under the screens opened over it, and shows that same
// page, with what it held, when the expense's address is opened again.
import { describe, expect, it } from 'vitest';

import { pageEnters, pageLeft } from '../../../../base/frontend/__tests__/page-view';
import { expenseDetail, expenseRow } from '../__tests__/fixtures';
import { flush } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';

type Review = Awaited<ReturnType<typeof openReview>>;

const CONFIRMED = expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 });
const completeShown = (s: Review) => s.wrapper.find('[data-testid="expense-review-complete"]');

async function confirmLast(s: Review): Promise<void> {
  s.answerBy({
    '/api/expense/expenses/update': [200, expenseDetail()],
    '/api/expense/expenses/confirm': [200, CONFIRMED],
  });
  await s.wrapper.get('[data-testid="expense-confirm"]').trigger('click');
  await flush();
}

/** The page of `e1` left for the list. */
async function leftForTheList(s: Review): Promise<void> {
  await s.router.push('/expense/expenses');
  pageLeft(s.wrapper);
  await flush();
}

describe('ExpenseDetailPage: an expense whose page Ionic kept, opened again', () => {
  it('the last one confirmed opens again with its document and its data, not «All reviewed»', async () => {
    const s = await openReview();
    await confirmLast(s);
    expect(completeShown(s).exists()).toBe(true);
    await leftForTheList(s);
    await s.router.push('/expense/expenses/e1');
    pageEnters(s.wrapper);
    await s.result('expense.expense.get', CONFIRMED, { id: 'e1' }, 2);
    expect(completeShown(s).exists()).toBe(false);
    expect(s.wrapper.getComponent({ name: 'ExpenseReadonly' }).props('expense')).toMatchObject({ id: 'e1', status: 'confirmed' });
    expect(s.wrapper.find('[data-testid="expense-edit"]').exists()).toBe(true);
  });

  it('counts in «All reviewed» every expense the queue confirmed before reaching it', async () => {
    const s = await openReview(expenseDetail(), [expenseRow()]);
    await leftForTheList(s);
    // The review of e2 confirmed it and moved on to e1, carrying the batch so far.
    await s.router.push('/expense/expenses/e2');
    await s.router.replace({ path: '/expense/expenses/e1', state: { expenseReviewSummary: { count: 1, total: 12100, vat: 2100 } } });
    pageEnters(s.wrapper);
    await flush();
    await confirmLast(s);
    const complete = completeShown(s).text();
    expect(complete).toContain('2 expenses registered');
    expect(complete).toContain('€242.00');
    expect(complete).toContain('Input VAT €42.00');
  });
});
