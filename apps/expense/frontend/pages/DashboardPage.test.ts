import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { ACCOUNTANT, itPaintsTheTabsItsSessionOpens, mountExpense, tabsOf, VIEWER } from '../__tests__/mount-expense';
import ExpenseStats from '../components/ExpenseStats.vue';
import DashboardPage from './DashboardPage.vue';

const open = (options: Parameters<typeof mountExpense>[1] = {}) => mountExpense(DashboardPage, { path: '/expense/dashboard', ...options });

describe('DashboardPage', () => {
  itPaintsTheTabsItsSessionOpens(open, [
    ['dashboard', 'Dashboard'],
    ['expenses', 'Expenses'],
    ['suppliers', 'Suppliers'],
    ['balance', 'Balance'],
  ]);

  it('frames the app with its title and its sections tab bar', async () => {
    const mounted = await open();
    const page = mounted.wrapper.getComponent(AppPage);
    expect(page.props('title')).toBe('Expenses');
    expect(page.props('tabsLabel')).toBe('Expense sections');
  });

  it('shows the figures of the app', async () => {
    const mounted = await open();
    expect(mounted.wrapper.findComponent(ExpenseStats).exists()).toBe(true);
  });

  it('leaves out the balance tab for whoever cannot see the balance', async () => {
    expect(tabsOf((await open({ session: VIEWER })).wrapper).map(([id]) => id)).toEqual(['dashboard', 'expenses', 'suppliers']);
    expect(tabsOf((await open({ session: ACCOUNTANT })).wrapper).map(([id]) => id)).toEqual(['dashboard', 'expenses', 'suppliers', 'balance']);
  });

  it('speaks Spanish', async () => {
    const mounted = await open({ locale: 'es' });
    expect(mounted.wrapper.getComponent(AppPage).props('title')).toBe('Gastos');
    expect(mounted.wrapper.getComponent(AppPage).props('tabsLabel')).toBe('Secciones de Gastos');
  });
});
