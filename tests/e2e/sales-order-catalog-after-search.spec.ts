// «Catálogo» after a search with the magnifier, in the three sizes the fleet checks a screen at, as the owner of `a`, in
// Spanish: «Catálogo» shows its category, «Todo» the whole catalog, and not what the magnifier found; the next
// customer's catalog starts on «Todo» too, not on the search made for the one before. Every row carries the run's tag;
// the orders go away after the file.
// flow: SALES_ORDER-F02
import { expect, type Page, test } from '@playwright/test';

import { FLEET_SIZES, shown } from './page-on-view';
import { signedInSpanish } from './login';
import { cleanSalesOrders, customerWithoutGroup, hook, pickBar, pickCustomer, shopFor, snapOrder } from './sales-order-helpers';
import { A } from './stack';

test.afterAll(() => {
  cleanSalesOrders();
});

const productRows = (page: Page) => shown(page).locator('ion-item.product-rows__item');
const tabs = (page: Page) => hook(page, 'sales-order-products-tabs');

/** The lager alone, found with the magnifier. */
async function searchTheLager(page: Page, name: string): Promise<void> {
  await tabs(page).locator('[title="Buscar en todo"]').click();
  await hook(page, 'sales-order-product-search').locator('input').fill(name);
  await expect(productRows(page)).toHaveCount(1);
}

/** «Catálogo» opened: on «Todo», with more than the one product the magnifier found (the run has two). */
async function openWholeCatalog(page: Page): Promise<void> {
  await tabs(page).locator('ion-segment-button', { hasText: 'Catálogo' }).click();
  // Ionic hands the chip's state to the button inside it.
  await expect(hook(page, 'sales-order-category-all').locator('button')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => productRows(page).count()).toBeGreaterThan(1);
}

for (const viewport of FLEET_SIZES) {
  const size = `${viewport.width}x${viewport.height}`;
  test(`«Catálogo» shows the whole catalog after a search, also for the next customer, at ${size}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    const tag = `cat-${viewport.width}-${Date.now().toString(36)}`;
    const shop = await shopFor(context, tag);
    const port = await customerWithoutGroup(context, tag);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);

    await test.step('«Catálogo» shows «Todo» after the magnifier found the lager alone', async () => {
      await searchTheLager(page, shop.beer.name);
      await openWholeCatalog(page);
    });

    await test.step('the next customer’s catalog starts on «Todo»', async () => {
      await searchTheLager(page, shop.beer.name);
      await hook(page, 'sales-order-change-customer').click();
      await pickCustomer(page, port);
      await openWholeCatalog(page);
      await snapOrder(page, `F02-catalog-after-search-${size}`);
    });
    await context.close();
  });
}
