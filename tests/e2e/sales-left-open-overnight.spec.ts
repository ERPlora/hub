// The Sales screen left open from one day to the next, in Chrome: the browser's clock starts a day behind the server's
// and catches up with the page still open, as on a counter left on at closing time. «Today» moves to the new day by
// itself: a sale charged today, which the screen did not show while its «Today» was still yesterday, comes into the
// table and the figures without a reload (hub#4465). What the run creates is deleted.
// flow: SALE-F28
import { expect, test } from '@playwright/test';

import { capture } from './captures';
import { cleanInventory, createProduct } from './inventory-helpers';
import { login } from './login';
import { FLEET_SIZES, shown } from './page-on-view';
import { psql } from './psql';
import { chargeByApi, cleanSales, drawerOff, restoreDrawer, stamp } from './sale-helpers';
import { A } from './stack';

const RUN = stamp();
const SKU = `E2E-NIGHT-${RUN}`;
const DAY = 24 * 60 * 60_000;
let zone = '';
let saleId = '';

test.beforeAll(async ({ browser }) => {
  zone = psql("select timezone from base_hub where slug = 'a'");
  psql("update base_hub set timezone = 'Europe/Madrid' where slug = 'a'");
  const context = await browser.newContext({ baseURL: A });
  await login(await context.newPage(), A, '/sale/sales');
  await drawerOff(context);
  await createProduct(context, { name: `E2E Night ${RUN}`, sku: SKU, price: 900 });
  saleId = (await chargeByApi(context, { lines: [{ product: SKU }], payments: [{ method: 'card' }] })).id;
  await context.close();
});

test.afterAll(() => {
  cleanSales();
  restoreDrawer();
  cleanInventory();
  psql(`update base_hub set timezone = '${zone}' where slug = 'a'`);
});

for (const size of FLEET_SIZES) {
  test(`SALE-F28 at ${size.width}: «Today» left open overnight moves to the new day and shows what was charged in it (hub#4465)`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.clock.install({ time: new Date(Date.now() - DAY) });
    await login(page, A, '/sale/sales');
    const screen = shown(page);
    const sale = screen.locator(`[data-testid=sales-table-row][data-id="${saleId}"]`);
    await expect(screen.locator('[data-testid=sales-range-today]')).toBeVisible();
    await expect(screen.locator('[data-testid=sales-empty], [data-testid=sales-table-row]').first()).toBeVisible();
    await expect(sale).toHaveCount(0);
    await page.clock.fastForward(DAY);
    await expect(sale).toHaveCount(1);
    await capture(page, `sales-overnight-${size.width}`);
  });
}
