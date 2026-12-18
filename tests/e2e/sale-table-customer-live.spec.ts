// TABLE-F32 and SALE-F04 in Chrome, with the real Tables, Sales and Customers apps (hub#3870): a waiter taps an occupied
// table on the floor plan and its check opens on the till with no customer; back on the floor plan, a long press on the
// table (a right click here) and «Assign customer» put a customer on its check. Back on the till, without reloading,
// the open check shows her name at once and «Charge › Invoice» brings it. What a run creates (its zone «E2E TCL <stamp>»,
// its table and check, its product and its customer) is deleted after it.
// flow: TABLE-F32
import { expect, type Page, test } from '@playwright/test';

import { cleanUp as cleanCustomers, createCard, e2eName, spanishMobile } from './customer-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { cleanInventory, createProduct } from './inventory-helpers';
import { cleanRoom, cleanSales, shots, stamp, tillReady } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { openApps } from './topbar';

const RUN = stamp();
const TAG = 'E2E TCL';
const table = { id: '', number: `${RUN}T`, check: '' };
let zoneId = '';

function cleanUp(): void {
  cleanCustomers();
  cleanSales();
  cleanRoom(TAG);
  cleanInventory();
}

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanUp();
  const { context } = await ownerPage(browser, '/table/floor-plan');
  const dish = await createProduct(context, { name: `E2E TCL bravas ${RUN}`, sku: `E2E-TCL-${RUN}`, price: 550, tax_category_key: 'restaurant.food' });
  zoneId = (await post<{ id: string }>(context, '/table/zones', { name: `${TAG} ${RUN}` })).id;
  table.id = (await post<{ id: string }>(context, '/table/tables', { zone_id: zoneId, number: table.number, capacity: 4 })).id;
  table.check = (await post<{ order_id: string }>(context, '/table/sessions/open', { table_id: table.id, guests_count: 2 })).order_id;
  await post(context, '/sale/orders/add_line', { order_id: table.check, product_id: dish.id, quantity: '1' }, 200);
  await context.close();
});

test.afterAll(() => {
  cleanUp();
});

/** The floor plan in service, on the run's zone. */
async function floorPlan(page: Page): Promise<void> {
  const floor = shown(page);
  await floor.locator('[data-testid=table-floor-mode-service]').click();
  await floor.locator(`[data-testid=table-floor-zone-tab-${zoneId}]`).click();
}

test('TABLE-F32, SALE-F04: a customer put on a table from the floor plan reaches its check open on the till at once, and «Invoice» brings her name', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: 1280, height: 800 });
  try {
    await saveSessionForTheSweep(context);
    const card = await createCard(context, { name: e2eName('TCL'), phone: spanishMobile() });
    await floorPlan(page);
    await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
    await tillReady(page);
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`Table ${table.number}`);
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toBeHidden();

    // To the floor plan from «My apps», with the till behind: the table's window puts the customer on its check.
    const apps = await openApps(page);
    await apps.locator('[data-testid=apps-launcher-app]', { hasText: 'Tables' }).click();
    await floorPlan(page);
    await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click({ button: 'right' });
    const sheet = page.locator('ion-modal[data-testid=table-sheet]');
    await sheet.locator('[data-testid=customer-search-trigger]').click();
    const search = page.locator('ion-modal[data-testid=customer-search-modal][data-parent-ion-modal]');
    await search.locator('[data-testid=customer-picker-search] input').fill(card.name);
    await search.locator(`[data-testid=customer-picker-result-${card.id}]`).click();
    await expect(search).toBeHidden();
    await expect(sheet.locator('[data-testid=customer-search-trigger]')).toContainText(card.name);
    await sheet.locator('[data-testid=table-sheet-done]').click();
    await expect(sheet).toBeHidden();

    // Back to the till without reloading: the check on screen has her, and the invoice is made out to her.
    await page.goBack();
    await tillReady(page);
    await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(`Table ${table.number}`);
    await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toHaveText(card.name);
    await shots(page, 'sale-table-customer-live', async () => {
      // On a phone the check is a drawer: opened, it shows her too.
      const chip = shown(page).locator('[data-testid=pos-customer-chip]');
      if (!(await chip.isVisible())) await shown(page).locator('[data-testid=pos-cart-fab]').click();
      await expect(chip).toHaveText(card.name);
    });
    await tillReady(page);
    await shown(page).locator('[data-testid=pos-charge]').click();
    await page.locator('[data-testid=sale-checkout-doc-invoice]').click();
    await expect(page.locator('[data-testid=sale-checkout-recipient-name] input')).toHaveValue(card.name);
  } finally {
    await context.close();
  }
});
