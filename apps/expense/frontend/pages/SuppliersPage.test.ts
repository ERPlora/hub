import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { itPaintsTheTabsItsSessionOpens, mountExpense } from '../__tests__/mount-expense';
import SupplierList from '../components/SupplierList.vue';
import SuppliersPage from './SuppliersPage.vue';

const open = (locale: 'en' | 'es' = 'en') => mountExpense(SuppliersPage, { path: '/expense/suppliers', locale });

describe('SuppliersPage', () => {
  itPaintsTheTabsItsSessionOpens(open, [
    ['dashboard', 'Dashboard'],
    ['expenses', 'Expenses'],
    ['suppliers', 'Suppliers'],
    ['balance', 'Balance'],
  ]);

  it('shows the suppliers under the app title, in English and in Spanish', async () => {
    const mounted = await open();
    await mounted.live();
    expect(mounted.wrapper.findComponent(SupplierList).exists()).toBe(true);
    expect(mounted.wrapper.getComponent(AppPage).props('title')).toBe('Expenses');
    expect((await open('es')).wrapper.getComponent(AppPage).props('title')).toBe('Gastos');
  });
});
