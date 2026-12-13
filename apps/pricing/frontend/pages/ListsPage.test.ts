// Price Lists → Price Lists (WORKBOOK «Pantallas · Tarifas»): the price lists alone, in a table that fills the page
// under the app's tabs, Price Lists and Discounts. The discount rules have their own tab (DiscountsPage).
import { AppPage } from '@erplora/ui/shell';
import { describe, expect, it } from 'vitest';

import { EMPLOYEE, mountPricing } from '../__tests__/mount-pricing';
import { itIsATabWithOneTable } from '../__tests__/tab-page';
import PriceListsTable from '../components/PriceListsTable.vue';
import RulesTable from '../components/RulesTable.vue';
import ListsPage from './ListsPage.vue';

describe('ListsPage', () => {
  itIsATabWithOneTable({
    page: ListsPage,
    path: '/pricing/lists',
    tab: 'lists',
    table: PriceListsTable,
    other: RulesTable,
    statusKey: 'status',
  });

  it('an employee, who opens no entry of the menu, sees the lists without tabs', async () => {
    const m = await mountPricing(ListsPage, { session: EMPLOYEE });
    expect(m.wrapper.findComponent(AppPage).props('tabs')).toEqual([]);
    expect(m.wrapper.findComponent(PriceListsTable).exists()).toBe(true);
  });
});
