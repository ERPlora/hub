// Price Lists → Discounts (WORKBOOK «Pantallas · Descuentos»): the discount rules alone, in a table that fills the page
// under the app's tabs with Discounts lit. A discount belongs to no price list, so it has its own tab. The rules keep
// their state in the address under «rules.», as links made when they shared the screen with the price lists say it.
import { describe } from 'vitest';

import { itIsATabWithOneTable } from '../__tests__/tab-page';
import PriceListsTable from '../components/PriceListsTable.vue';
import RulesTable from '../components/RulesTable.vue';
import DiscountsPage from './DiscountsPage.vue';

describe('DiscountsPage', () => {
  itIsATabWithOneTable({
    page: DiscountsPage,
    path: '/pricing/discounts',
    tab: 'discounts',
    table: RulesTable,
    other: PriceListsTable,
    statusKey: 'rules.status',
  });
});
