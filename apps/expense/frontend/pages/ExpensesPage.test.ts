import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { mountExpense } from '../__tests__/mount-expense';
import BalanceReport from '../components/BalanceReport.vue';
import ExpenseList from '../components/ExpenseList.vue';
import ExpenseTabs from '../components/ExpenseTabs.vue';
import SupplierList from '../components/SupplierList.vue';
import ExpensesPage from './ExpensesPage.vue';

describe('ExpensesPage', () => {
  it('frames the app with the three internal sections and no custom AppPage tab list', async () => {
    const mounted = await mountExpense(ExpensesPage);
    expect(mounted.wrapper.getComponent(AppPage).props('title')).toBe('Expenses');
    expect(mounted.wrapper.getComponent(AppPage).props('tabs') ?? []).toEqual([]);
    expect(mounted.wrapper.getComponent(ExpenseTabs).text()).toContain('Expenses');
    expect(mounted.wrapper.getComponent(ExpenseTabs).text()).toContain('Suppliers');
    expect(mounted.wrapper.getComponent(ExpenseTabs).text()).toContain('Balance');
  });

  it('shows the expense list by default', async () => {
    const mounted = await mountExpense(ExpensesPage);
    await mounted.live();
    expect(mounted.wrapper.findComponent(ExpenseList).exists()).toBe(true);
  });

  it('opens suppliers from the address', async () => {
    const mounted = await mountExpense(ExpensesPage, { path: '/expense?tab=suppliers' });
    await mounted.live();
    expect(mounted.wrapper.findComponent(SupplierList).exists()).toBe(true);
    expect(mounted.wrapper.findComponent(ExpenseList).exists()).toBe(false);
  });

  it('opens the balance from the address', async () => {
    const mounted = await mountExpense(ExpensesPage, { path: '/expense?tab=balance' });
    await mounted.live();
    expect(mounted.wrapper.findComponent(BalanceReport).exists()).toBe(true);
    expect(mounted.wrapper.findComponent(ExpenseList).exists()).toBe(false);
  });

  it('speaks Spanish', async () => {
    const mounted = await mountExpense(ExpensesPage, { locale: 'es' });
    expect(mounted.wrapper.getComponent(AppPage).props('title')).toBe('Gastos');
    expect(mounted.wrapper.getComponent(ExpenseTabs).text()).toContain('Proveedores');
  });
});
