import { describe, expect, it } from 'vitest';

import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseReviewComplete from './ExpenseReviewComplete.vue';

describe('ExpenseReviewComplete', () => {
  it('summarises the confirmed queue and opens the dashboard with its balance', async () => {
    const mounted = await mountExpense(ExpenseReviewComplete, {
      props: { summary: { count: 2, total: 24200, vat: 4200 } },
      locale: 'es',
    });
    expect(mounted.wrapper.text()).toContain('Todo revisado');
    expect(mounted.wrapper.text()).toContain('2 gastos registrados');
    expect(mounted.wrapper.get('[data-testid="expense-review-balance"]').text()).toBe('Ver balance');
    await mounted.wrapper.get('[data-testid="expense-review-balance"]').trigger('click');
    await flush();
    expect(mounted.router.currentRoute.value.fullPath).toBe('/expense/dashboard');
  });
});
