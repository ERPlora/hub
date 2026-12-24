// flow: SALE-F07 (apps/sale/WORKBOOK.md) with TAX-F21 (apps/tax/WORKBOOK.md) — a product and a service at a tax
// category of the business's own that Taxes deactivates are marked «VAT missing» in the till, a tap adds nothing and
// says why. Reactivated from elsewhere (another tab, another device, the assistant), with the till open all along and
// no reload, they lose the mark, the notice of the tap goes and the product goes into the check; deactivated again,
// the mark comes back the same way (hub#4378). Screenshots of the till in the three sizes. What this file creates is
// deleted after it.
import { type BrowserContext, expect, type Locator, type Page, test } from '@playwright/test';

import { capture } from './captures';
import { api } from './hub-api';
import { cleanInventory, createProduct, type Product } from './inventory-helpers';
import { login } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { psql } from './psql';
import { A } from './stack';
import { cleanSales, drawerOff, expectTakes, linesOf, openTillCart, restoreDrawer, stamp, tillIsPhone } from './sale-helpers';
import { cleanUp as cleanServices, named, post } from './service-helpers';
import { cleanUp as cleanTaxes, createRule } from './tax-helpers';

const RUN = stamp();
const KEY = `e2e.sale_switch_${RUN.toLowerCase()}`;
const BADGE = /^(VAT missing|Falta el IVA)$/;
const SAID = /^(Cannot be sold: no tax category\.|No se puede vender: sin categoría fiscal\.)/;

let wine: Product;
let massage: { id: string; name: string };

const productTile = (page: Page): Locator => shown(page).locator(`[data-testid=pos-product-${wine.id}]`);
const serviceTile = (page: Page): Locator => shown(page).locator(`[data-testid=pos-service-${massage.id}]`);
const tapNotice = (page: Page): Locator => shown(page).locator('[data-testid=pos-tap-notice]');

/** Taxes switches the category off or on, as another tab, another device or the assistant would. */
async function switchCategory(context: BrowserContext, on: boolean): Promise<void> {
  const res = await api(context, A, 'POST', `/tax/categories/${on ? 'activate' : 'deactivate'}`, { tax_category_key: KEY });
  expect(res.status, JSON.stringify(res.data)).toBe(200);
}

/** A marker the page loses if it is loaded again: what changes has to come live. */
async function markPage(page: Page): Promise<void> {
  await page.evaluate(() => Object.assign(window, { e2eSameLoad: true }));
}

async function expectSameLoad(page: Page): Promise<void> {
  expect(await page.evaluate(() => (window as unknown as { e2eSameLoad?: boolean }).e2eSameLoad), 'the till was not reloaded').toBe(true);
}

async function expectBlocked(page: Page, blocked: boolean): Promise<void> {
  for (const tile of [productTile(page), serviceTile(page)]) {
    await expectTakes(tile, !blocked);
    if (blocked) await expect(tile.locator('.pos-tile__badge')).toHaveText(BADGE);
    else await expect(tile.locator('.pos-tile__badge')).toHaveCount(0);
  }
}

async function openTill(page: Page): Promise<void> {
  await page.goto(`${A}/sale/pos`);
  await shown(page).locator('[data-testid=pos-till]').waitFor({ state: 'visible' });
  await productTile(page).waitFor({ state: 'visible' });
  await serviceTile(page).waitFor({ state: 'visible' });
}

test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext({ baseURL: A });
  const page = await context.newPage();
  await login(page, A, '/sale/pos');
  // The till opens without a cash session: the drawer's lock is sale-cash-gate.spec.ts's.
  await drawerOff(context);
  const created = await api(context, A, 'POST', '/tax/categories', { key: KEY, name: `E2E switch ${RUN}` });
  expect(created.status, JSON.stringify(created.data)).toBe(201);
  // With a rule in force, what carries the category sells once it is active.
  await createRule(context, { country_code: 'ES', tax_category_key: KEY, rate_pct: '21' });
  wine = await createProduct(context, { name: `E2E Wine ${RUN}`, sku: `E2E-SW-W-${RUN}`, price: 450, tax_category_key: KEY });
  massage = await post<{ id: string; name: string }>(context, '/service/services', {
    name: named('Massage'),
    price: 3000,
    tax_category_key: KEY,
  });
  await context.close();
});

test.afterAll(() => {
  cleanSales();
  cleanServices();
  cleanInventory();
  cleanTaxes();
  restoreDrawer();
});

test('SALE-F07 (hub#4378): a category reactivated in Taxes lets the open till sell what carries it, with no reload', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  await switchCategory(context, false);
  await openTill(page);
  await expectBlocked(page, true);
  await productTile(page).click({ force: true });
  await expect(tapNotice(page)).toHaveText(SAID);
  await expect(linesOf(page, wine)).toHaveCount(0);
  await markPage(page);

  await switchCategory(context, true);
  await expectBlocked(page, false);
  await expect(tapNotice(page)).toBeHidden();
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await expect(productTile(page)).toBeVisible();
    // On a phone the check becomes a drawer that slides away (0.25 s): the shot waits until it is gone.
    if (await tillIsPhone(page)) await expect(shown(page).locator('[data-testid=pos-cart-drawer]')).toBeHidden();
    await capture(page, `HUB-4378-reactivated-${size.label}`);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await productTile(page).click();
  await openTillCart(page);
  await expect(linesOf(page, wine)).toHaveCount(1);
  await expect(tapNotice(page)).toHaveCount(0);
  await expectSameLoad(page);
  // The owner's session for the fleet's visual sweep (`ui-clip-sweep.sh --storage-state`), when asked.
  if (process.env.E2E_SAVE_STORAGE_STATE) await context.storageState({ path: process.env.E2E_SAVE_STORAGE_STATE });
});

test('SALE-F07 (hub#4378): a category deactivated in Taxes marks what carries it in the open till at once', async ({ page, context }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await login(page, A, '/sale/pos');
  // Setup, whatever the test before left: the category active.
  psql(`update tax_taxcategory set is_active = true where key = '${KEY}'`);
  await openTill(page);
  await expectBlocked(page, false);
  await markPage(page);

  await switchCategory(context, false);
  await expectBlocked(page, true);
  await expect(shown(page).locator('[data-testid=pos-catalog-health]')).toBeVisible();
  await serviceTile(page).click({ force: true });
  await expect(tapNotice(page)).toHaveText(SAID);
  await expectSameLoad(page);
  for (const size of THREE_SIZES) {
    await page.setViewportSize({ width: size.width, height: size.height });
    await expect(productTile(page)).toBeVisible();
    if (await tillIsPhone(page)) await expect(shown(page).locator('[data-testid=pos-cart-drawer]')).toBeHidden();
    await capture(page, `HUB-4378-deactivated-${size.label}`);
  }
});
