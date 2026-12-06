import { describe, expect, it } from 'vitest';

import { flush, mountExpense } from '../__tests__/mount-expense';
import ExpenseTabs from './ExpenseTabs.vue';

describe('ExpenseTabs', () => {
  it('shows the three internal sections without adding them to the app menu', async () => {
    const mounted = await mountExpense(ExpenseTabs);
    expect(mounted.wrapper.findAll('ion-segment-button').map((button) => button.text())).toEqual(['Expenses', 'Suppliers', 'Balance']);
    expect(mounted.wrapper.get('ion-segment').attributes('aria-label')).toBe('Expense sections');
  });

  it('opens the selected section in the address', async () => {
    const mounted = await mountExpense(ExpenseTabs);
    await mounted.wrapper.get('[data-testid="expense-tab-balance"]').trigger('click');
    await flush();
    expect(mounted.router.currentRoute.value.fullPath).toBe('/expense?tab=balance');
  });

  it('marks the section named by the address', async () => {
    const mounted = await mountExpense(ExpenseTabs, { path: '/expense?tab=suppliers' });
    expect((mounted.wrapper.get('ion-segment').element as HTMLElement & { value?: string }).value).toBe('suppliers');
  });

  it('keeps the chosen period when moving between sections', async () => {
    const mounted = await mountExpense(ExpenseTabs, { path: '/expense?tab=balance&period=2026-Q1' });
    await mounted.wrapper.get('[data-testid="expense-tab-expenses"]').trigger('click');
    await flush();
    expect(mounted.router.currentRoute.value.fullPath).toBe('/expense?period=2026-Q1');
    await mounted.wrapper.get('[data-testid="expense-tab-balance"]').trigger('click');
    await flush();
    expect(mounted.router.currentRoute.value.fullPath).toBe('/expense?tab=balance&period=2026-Q1');
  });
});
