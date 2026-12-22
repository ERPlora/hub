// TIP-F02 and SALE-F39 in Chrome, with the real Tables, Sales and Tips apps (hub#4009): a table is charged by card with a
// tip and the network drops just as the tip is saved. The Charge sheet stays, saying so; behind it the till has let the
// charged check go: no table, no lines, nothing to pay. «Retry» saves the tip once and the receipt opens; «Close» opens
// it too, without the tip. Seen on a phone, a tablet and a desk. What a run creates (its zone «E2E TNS <stamp>», its
// tables, checks, sales, tips and product) is deleted after it, and Tips goes back as it was.
// flow: TIP-F02
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { cleanFloorRun, floorPlanOn, type RunTable, setUpFloorRun } from './floor-run-helpers';
import type { Product } from './inventory-helpers';
import { horizontalOverflow, shown } from './page-on-view';
import { psql } from './psql';
import { openCharge } from './sale-charge-helpers';
import { openTillCart, stamp, tillReady } from './sale-helpers';
import { THREE_SIZES } from './screen';
import { ownerPage } from './service-helpers';
import { settled } from './still';
import { askForTips, newestTip, type PayMethod, payMethods, type TipSettings, tipsBack } from './tip-helpers';

const RUN = stamp();
const TAG = 'E2E TNS';
const retried: RunTable = { id: '', number: `${RUN}R`, check: '' };
const closed: RunTable = { id: '', number: `${RUN}C`, check: '' };
const turnedOn: string[] = [];
let zoneId = '';
let dish: Product;
let card: PayMethod;
let before: TipSettings;

test.use({ locale: 'en-US' });

test.beforeAll(async ({ browser }) => {
  cleanFloorRun(TAG);
  const { context } = await ownerPage(browser, '/table/floor-plan');
  before = await askForTips(context, turnedOn, 2);
  card = (await payMethods(context)).find((method) => method.type === 'card')!;
  ({ zoneId, dish } = await setUpFloorRun(context, { tag: TAG, stamp: RUN, tables: [retried, closed] }));
  await context.close();
});

test.afterAll(async ({ browser }) => {
  // A tip keeps its sale: it goes first, or the sales of this run could not be deleted.
  psql(`delete from tip_tip where sale_id in (select sale_id from sale_saleline where sku = '${dish.sku}')`);
  cleanFloorRun(TAG);
  const { context } = await ownerPage(browser, '/sale/pos');
  await tipsBack(context, before, turnedOn);
  await context.close();
});

/** `table` charged by card with its tip while the network drops the tip: the sheet, saying it was not saved. */
async function chargedWithoutItsTip(page: Page, table: RunTable): Promise<Locator> {
  await floorPlanOn(page, zoneId);
  await shown(page).locator(`[data-testid=table-floor-tile-${table.id}]`).click();
  await tillReady(page);
  await openTillCart(page);
  await expect(shown(page).locator('[data-testid=pos-check-title]')).toHaveValue(/Table/);
  await page.route('**/api/tip/tips', (route) => (route.request().method() === 'POST' ? route.abort() : route.continue()));
  const sheet = await openCharge(page);
  await expect(sheet.locator('[data-testid=tip-step]')).toBeVisible();
  await sheet.locator(`[data-testid=sale-checkout-method-${card.id}]`).click();
  await sheet.locator('[data-testid=sale-checkout-confirm]').click();
  await expect(sheet.locator('[data-testid=sale-checkout-steps-failed]')).toContainText('The sale is charged, but the tip has not been saved.');
  return sheet;
}

/** The till behind the sheet, on a new sale: the charged check left nothing on it. */
async function expectNewSaleBehind(page: Page): Promise<void> {
  const till = shown(page);
  await expect(till.locator('[data-testid=pos-check-title]')).not.toHaveValue(/Table/);
  await expect(till.locator('[data-testid=pos-table-chip]')).toHaveCount(0);
  await expect(till.locator('[data-testid=pos-cart-drawer]')).not.toContainText(dish.name);
}

const receipt = (page: Page) => page.locator('[data-testid=sale-document-modal] [data-testid=sale-receipt]');

async function atThePlan(browser: Parameters<typeof ownerPage>[0], look: (page: Page, context: BrowserContext) => Promise<void>): Promise<void> {
  const { context, page } = await ownerPage(browser, '/table/floor-plan', { width: 390, height: 844 });
  try {
    await look(page, context);
  } finally {
    await context.close();
  }
}

test('TIP-F02: with the tip not saved the charged table is no longer behind the sheet, and «Retry» saves the tip and opens the receipt', async ({ browser }) => {
  await atThePlan(browser, async (page) => {
    const sheet = await chargedWithoutItsTip(page, retried);
    await expectNewSaleBehind(page);
    for (const size of THREE_SIZES) {
      await page.setViewportSize(size);
      await settled(page);
      await expect(sheet.locator('[data-testid=sale-checkout-steps-retry]')).toBeInViewport();
      await expectNewSaleBehind(page);
      expect(await horizontalOverflow(page), `${size.width}x${size.height}`).toBe(0);
      await capture(page, `tip-not-saved-check-gone-${size.width}x${size.height}`);
    }
    await page.unroute('**/api/tip/tips');
    await sheet.locator('[data-testid=sale-checkout-steps-retry]').click();
    await expect(sheet).toBeHidden();
    await expect(receipt(page)).toBeVisible();
    // 5 % of €5.50, on the card.
    expect(await newestTip(page)).toMatchObject({ method_type: 'card', amount: 28 });
  });
});

test('TIP-F02: «Close» leaves the tip and opens the receipt, and the till stays on the new sale', async ({ browser }) => {
  await atThePlan(browser, async (page) => {
    const sheet = await chargedWithoutItsTip(page, closed);
    await sheet.locator('[data-testid=sale-checkout-steps-close]').click();
    await expect(sheet).toBeHidden();
    await expect(receipt(page)).toBeVisible();
    await expectNewSaleBehind(page);
  });
});
