import { describe, expect, it } from 'vitest';

import { expenseDetail } from '../__tests__/fixtures';
import { flush } from '../__tests__/mount-expense';
import { openReview } from '../__tests__/review-page';

async function setup() {
  const detail = expenseDetail({ paid: false, due_date: '2026-12-20' });
  const mounted = await openReview(detail);
  mounted.answerBy({
    '/api/expense/expenses/update': [200, detail],
    '/api/expense/expenses/confirm': [200, expenseDetail({ status: 'confirmed', registry_year: 2026, registry_number: 1 })],
  });
  return mounted;
}

async function pressEnter(element: Element): Promise<void> {
  element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
  await flush();
}

function commands(s: Awaited<ReturnType<typeof setup>>): string[] {
  return s.sent().map((call) => call.path).filter((path) => path.startsWith('/api/expense/expenses/'));
}

describe('ExpenseDetailPage: Enter', () => {
  it('confirms the expense when pressed in a text field', async () => {
    const s = await setup();
    await pressEnter(s.wrapper.get('[data-testid="expense-form-supplier"]').element);
    expect(commands(s)).toEqual(['/api/expense/expenses/update', '/api/expense/expenses/confirm']);
  });

  it.each(['expense-form-paid', 'expense-form-kind'])('only picks the option of %s, without confirming', async (testid) => {
    const s = await setup();
    const option = s.wrapper.get(`[data-testid="${testid}"] ion-segment-button`).element;
    await pressEnter(option);
    expect(commands(s)).toEqual([]);
  });

  it('only opens the date picker in the date field, without confirming', async () => {
    const s = await setup();
    await pressEnter(s.wrapper.get('[data-testid="expense-form-date"] ion-input').element);
    expect(commands(s)).toEqual([]);
  });
});
