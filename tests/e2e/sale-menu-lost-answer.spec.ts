// flow: SALE-F12, COMBO-F07
// A menu added to an open check in the till, with its answer lost on its way in Chrome (hub#4538): the connection is cut
// after the server added it. The sheet says that it could not be confirmed, and «Add» again closes it with the check the
// first try made: the menu is on the check once. The first menu opens the check; the second is the one whose answer is
// lost. What a run makes — products `E2E-SML-<run>-…`, its menu «e2e Lost Till Menu …» and its check — goes.
import { expect, test } from '@playwright/test';

import { cleanInventory, createProduct } from './inventory-helpers';
import { hostPage, saveSessionForTheSweep } from './login';
import { pressedTwice } from './lost-answer';
import { shown } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { addTheMenu, cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { ownerPage, post } from './service-helpers';

const RUN = stamp();
const SKU = `E2E-SML-${RUN}`;
const MENU = `e2e Lost Till Menu ${RUN}`;
const FOOD = 'restaurant.food';

let menuId = '';
let hake = '';

function cleanRun(): void {
  const combos = "select id from combo_combo where name like 'e2e Lost Till Menu %'";
  const groups = `select id from combo_choicegroup where combo_id in (${combos})`;
  psql(
    [`delete from combo_choiceoption where group_id in (${groups})`, `delete from combo_choicegroup where combo_id in (${combos})`, `delete from combo_combo where id in (${combos})`].join(
      '; ',
    ),
  );
}

test.beforeAll(async ({ browser }) => {
  cleanRun();
  const { context } = await hostPage(browser, A, { next: '/sale/pos' });
  await drawerOff(context);
  menuId = (await post<{ id: string }>(context, '/combo/combos', { name: MENU, kitchen_name: 'MENU', price: 600, tax_category_key: FOOD })).id;
  await post(context, '/combo/groups', { combo: MENU, name: 'Mains' });
  await createProduct(context, { name: 'Hake', sku: `${SKU}-HAK`, price: 1400, tax_category_key: FOOD });
  hake = (await post<{ id: string }>(context, '/combo/options', { combo: MENU, group: 'Mains', product: `${SKU}-HAK` })).id;
  await context.close();
});

test.afterAll(() => {
  cleanSales();
  cleanRun();
  cleanInventory();
  restoreDrawer();
});

test('SALE-F12: «Add» after a lost answer leaves the menu once on the check', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/sale/pos');
  try {
    await saveSessionForTheSweep(context);
    const sheet = page.locator('ion-modal[data-testid=pos-menu]');
    const tile = shown(page).locator(`[data-testid=pos-menu-${menuId}]`);
    await tile.click();
    await sheet.locator(`[data-testid=pos-menu-dish-${hake}]`).click();
    await addTheMenu(sheet);
    await tile.click();
    await sheet.locator(`[data-testid=pos-menu-dish-${hake}]`).click();
    await pressedTwice(
      page,
      { submit: sheet.locator('[data-testid=pos-menu-add]'), notice: sheet.locator('[data-testid=pos-menu-error]') },
      {
        path: '/sale/orders/add_combo_line',
        status: 200,
        said: 'We couldn’t confirm whether the menu was added to the check. Adding it again won’t add it twice.',
        capture: 'pos-menu',
      },
    );
    await expect(sheet).toBeHidden();
    expect(psql(`select count(*) from sale_orderline where combo_id = '${menuId}' and removed_at is null`)).toBe('2');
  } finally {
    await context.close();
  }
});
