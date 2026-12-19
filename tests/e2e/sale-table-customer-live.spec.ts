// TABLE-F32 and SALE-F04 in Chrome, with the real Tables, Sales and Customers apps (hub#3870): a waiter taps an occupied
// table on the floor plan and its check opens on the till with no customer; back on the floor plan, a long press on the
// table (a right click here) and «Assign customer» put a customer on its check. Back on the till, without reloading,
// the open check shows her name at once and «Charge › Invoice» brings it. What a run creates (its zone «E2E TCL <stamp>»,
// its table and check, its product and its customer) is deleted after it.
// flow: TABLE-F32
import { expect, test } from '@playwright/test';

import { createCard, e2eName, spanishMobile } from './customer-helpers';
import { cleanFloorRun, customerOnTable, floorPlanFromMyApps, floorPlanOn, type RunTable, setUpFloorRun } from './floor-run-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { openTillCart, shots, stamp, tillReady } from './sale-helpers';
import { ownerPage } from './service-helpers';
import { settled } from './still';

const RUN = stamp();
const TAG = 'E2E TCL';
const table: RunTable = { id: '', number: `${RUN}T`, check: '' };
let zoneId = '';

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanFloorRun(TAG);
  const { context } = await ownerPage(browser, '/table/floor-plan');
  ({ zoneId } = await setUpFloorRun(context, { tag: TAG, stamp: RUN, tables: [table] }));
  await context.close();
});

test.afterAll(() => {
  cleanFloorRun(TAG);
});

test('TABLE-F32, SALE-F04: a customer put on a table from the floor plan reaches its check open on the till at once, and «Invoice» brings her name', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: 1280, height: 800 });
  try {
    await saveSessionForTheSweep(context);
    const card = await createCard(context, { name: e2eName('TCL'), phone: spanishMobile() });
    await floorPlanOn(page, zoneId);
    await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
    await tillReady(page);
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`Table ${table.number}`);
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toBeHidden();

    // To the floor plan from «My apps», with the till behind: the table's window puts the customer on its check.
    await floorPlanFromMyApps(page, zoneId);
    const sheet = await customerOnTable(page, table.id, card);
    await expect(sheet.locator('[data-testid=customer-search-trigger]')).toContainText(card.name);
    await sheet.locator('[data-testid=table-sheet-done]').click();
    await expect(sheet).toBeHidden();

    // Back to the till without reloading: the check on screen has her, and the invoice is made out to her.
    await page.goBack();
    await tillReady(page);
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`Table ${table.number}`);
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toHaveText(card.name);
    await shots(page, 'sale-table-customer-live', async () => {
      await openTillCart(page);
      await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toHaveText(card.name);
      await settled(page);
    });
    await tillReady(page);
    await shown(page).locator('[data-testid=pos-charge]').click();
    await page.locator('[data-testid=sale-checkout-doc-invoice]').click();
    await expect(page.locator('[data-testid=sale-checkout-recipient-name] input')).toHaveValue(card.name);
  } finally {
    await context.close();
  }
});
