import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { ACCOUNTANT, itPaintsTheTabsItsSessionOpens, mountExpense, tabsOf, VIEWER } from '../__tests__/mount-expense';
import ExpenseReport from '../components/ExpenseReport.vue';
import ReportRestricted from '../components/ReportRestricted.vue';
import DashboardPage from './DashboardPage.vue';

const open = (options: Parameters<typeof mountExpense>[1] = {}) => mountExpense(DashboardPage, { path: '/expense/dashboard', ...options });

describe('DashboardPage', () => {
  itPaintsTheTabsItsSessionOpens(open, [
    ['dashboard', 'Dashboard'],
    ['expenses', 'Expenses'],
    ['suppliers', 'Suppliers'],
  ]);

  it('frames the app with its title and its sections tab bar', async () => {
    const mounted = await open();
    const page = mounted.wrapper.getComponent(AppPage);
    expect(page.props('title')).toBe('Expenses');
    expect(page.props('tabsLabel')).toBe('Expense sections');
  });

  it('is the report of the app, with the balance, for whoever sees it', async () => {
    const mounted = await open({ session: ACCOUNTANT });
    expect(mounted.wrapper.findComponent(ExpenseReport).exists()).toBe(true);
    expect(mounted.wrapper.findComponent(ReportRestricted).exists()).toBe(false);
  });

  it('keeps what is left to review, and no balance it could not read, for whoever cannot see the balance', async () => {
    const mounted = await open({ session: VIEWER });
    expect(mounted.wrapper.findComponent(ExpenseReport).exists()).toBe(false);
    expect(mounted.wrapper.findComponent(ReportRestricted).exists()).toBe(true);
    await mounted.live();
    expect(mounted.params('expense.balance.summary')).toEqual([]);
  });

  it('has the same three tabs whether or not the business figures can be seen', async () => {
    expect(tabsOf((await open({ session: VIEWER })).wrapper).map(([id]) => id)).toEqual(['dashboard', 'expenses', 'suppliers']);
    expect(tabsOf((await open({ session: ACCOUNTANT })).wrapper).map(([id]) => id)).toEqual(['dashboard', 'expenses', 'suppliers']);
  });

  it('speaks Spanish', async () => {
    const mounted = await open({ locale: 'es' });
    expect(mounted.wrapper.getComponent(AppPage).props('title')).toBe('Gastos');
    expect(mounted.wrapper.getComponent(AppPage).props('tabsLabel')).toBe('Secciones de Gastos');
  });
});
