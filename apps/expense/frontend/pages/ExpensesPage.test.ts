import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itPaintsTheTabsItsSessionOpens, mountExpense } from '../__tests__/mount-expense';
import ExpenseList from '../components/ExpenseList.vue';
import ExpenseStats from '../components/ExpenseStats.vue';
import ExpensesPage from './ExpensesPage.vue';

const open = (locale: 'en' | 'es' = 'en') => mountExpense(ExpensesPage, { path: '/expense/expenses', locale });

describe('ExpensesPage', () => {
  itPaintsTheTabsItsSessionOpens(open, [
    ['dashboard', 'Dashboard'],
    ['expenses', 'Expenses'],
    ['suppliers', 'Suppliers'],
    ['balance', 'Balance'],
  ]);

  it('shows only the list of expenses, without the figures above it', async () => {
    const mounted = await open();
    await mounted.live();
    expect(mounted.wrapper.findComponent(ExpenseList).exists()).toBe(true);
    expect(mounted.wrapper.findComponent(ExpenseStats).exists()).toBe(false);
  });

  it('frames the list with the app title, in English and in Spanish', async () => {
    expect((await open()).wrapper.getComponent(AppPage).props('title')).toBe('Expenses');
    expect((await open('es')).wrapper.getComponent(AppPage).props('title')).toBe('Gastos');
  });
});
