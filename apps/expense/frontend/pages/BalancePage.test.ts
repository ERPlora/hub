import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itPaintsTheTabsItsSessionOpens, mountExpense } from '../__tests__/mount-expense';
import BalanceReport from '../components/BalanceReport.vue';
import BalancePage from './BalancePage.vue';

const open = (locale: 'en' | 'es' = 'en') => mountExpense(BalancePage, { path: '/expense/balance', locale });

describe('BalancePage', () => {
  itPaintsTheTabsItsSessionOpens(open, [
    ['dashboard', 'Dashboard'],
    ['expenses', 'Expenses'],
    ['suppliers', 'Suppliers'],
    ['balance', 'Balance'],
  ]);

  it('shows the balance under the app title, in English and in Spanish', async () => {
    const mounted = await open();
    await mounted.live();
    expect(mounted.wrapper.findComponent(BalanceReport).exists()).toBe(true);
    expect(mounted.wrapper.getComponent(AppPage).props('title')).toBe('Expenses');
    expect((await open('es')).wrapper.getComponent(AppPage).props('title')).toBe('Gastos');
  });
});
