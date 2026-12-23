// SALE-F17 and CUSTOMER-F17 in Chrome, with the real Tables, Sales and Customers apps (hub#3982): a check with a
// customer is on the till and somebody else charges it, or deletes it, from another device. The till starts a new
// sale with no customer, so what is sold next is in nobody's name. The other device is the API here. What a run creates
// (its zone «E2E CEE <stamp>», its tables, checks and sales, its product and its customer) is deleted after it.
// flow: SALE-F17
import { type BrowserContext, expect, type Page, test } from '@playwright/test';

import { type Card, createCard, e2eName, spanishMobile } from './customer-helpers';
import { cleanFloorRun, floorPlanFromMyApps, floorPlanOn, type RunTable, setUpFloorRun } from './floor-run-helpers';
import type { Product } from './inventory-helpers';
import { saveSessionForTheSweep } from './login';
import { shown } from './page-on-view';
import { addToTill, chargeByApi, newestSaleOf, openTillCart, shots, stamp, tillReady } from './sale-helpers';
import { ownerPage, post } from './service-helpers';
import { settled } from './still';

const RUN = stamp();
const TAG = 'E2E CEE';
const charged: RunTable = { id: '', number: `${RUN}C`, check: '' };
const voided: RunTable = { id: '', number: `${RUN}V`, check: '' };
let zoneId = '';
let dish: Product;

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanFloorRun(TAG);
  const { context } = await ownerPage(browser, '/table/floor-plan');
  ({ zoneId, dish } = await setUpFloorRun(context, { tag: TAG, stamp: RUN, tables: [charged, voided] }));
  await context.close();
});

test.afterAll(() => {
  cleanFloorRun(TAG);
});

/** From the floor plan, `table` tapped: its check on the till with the customer of `card`. */
async function checkWithCustomer(page: Page, context: BrowserContext, table: RunTable, card: Card): Promise<void> {
  await post(context, '/customer/orders/link', { order_id: table.check, customer_id: card.id }, 200);
  await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
  await tillReady(page);
  await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toHaveText(card.name);
}

/** The till on a new sale: no check on it and nobody's name. */
async function expectNobody(page: Page): Promise<void> {
  await expect(shown(page).locator('[data-testid=pos-check-title]')).not.toHaveValue(/Table/);
  await expect(shown(page).locator('[data-testid=pos-customer-chip]')).toBeHidden();
}

test('SALE-F17, CUSTOMER-F17: a check charged or deleted on another device leaves its customer behind, and the next sale is in nobody’s name', async ({ browser }) => {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: 1280, height: 800 });
  try {
    await saveSessionForTheSweep(context);
    const card = await createCard(context, { name: e2eName('CEE'), phone: spanishMobile() });
    await floorPlanOn(page, zoneId);

    // Charged elsewhere while the till shows it.
    await checkWithCustomer(page, context, charged, card);
    await chargeByApi(context, { order_id: charged.check, payments: [{ method: 'card' }] });
    await expectNobody(page);

    // Deleted elsewhere while the waiter is on the floor plan, with the till behind it.
    await floorPlanFromMyApps(page, zoneId);
    await checkWithCustomer(page, context, voided, card);
    await floorPlanFromMyApps(page, zoneId);
    await post(context, '/sale/orders/void', { order_id: voided.check }, 200);
    await page.goBack();
    await tillReady(page);
    await expectNobody(page);

    // The next sale: charged with nobody's name on it.
    await addToTill(page, dish);
    await expect(shown(page).locator('[data-testid=pos-charge]')).toBeEnabled();
    await expectNobody(page);
    await shots(page, 'sale-check-ended-elsewhere-customer', async () => {
      await openTillCart(page);
      await expectNobody(page);
      await settled(page);
    });
    await tillReady(page);
    await shown(page).locator('[data-testid=pos-charge]').click();
    const sheet = page.locator('[data-testid=sale-checkout-modal]');
    await sheet.locator('[data-testid^=sale-checkout-method-]', { hasText: 'Card' }).click();
    await sheet.locator('[data-testid=sale-checkout-confirm]').click();
    await expect(sheet).toBeHidden();
    const sale = await newestSaleOf(context, dish.sku);
    expect({ customer: sale.customer_id, name: sale.customer_name }).toEqual({ customer: null, name: '' });
  } finally {
    await context.close();
  }
});
