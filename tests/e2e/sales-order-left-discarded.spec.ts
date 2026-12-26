// A new order left through «Mis apps» with its changes discarded is gone when Sales orders is opened again from «Mis
// apps»: «Nuevo pedido» starts blank, choosing the customer, in the three viewports (390, 834 and 1440 wide), as the
// owner of `a`, in Spanish. Ionic keeps the page of the order under the screens opened after it, and opening Sales
// orders again shows that same page. Every row carries the run's tag; the orders go away after the file.
// flow: SALES_ORDER-F01 SALES_ORDER-F02
import { expect, type Page, test } from '@playwright/test';

import { saveSessionForTheSweep, signedInSpanish } from './login';
import { shown, THREE_SIZES } from './page-on-view';
import { cleanSalesOrders, hook, pickBar, shopFor, snapOrder, typeBoxes } from './sales-order-helpers';
import { A } from './stack';
import { openApps } from './topbar';
import { question } from './unsaved-back-helpers';

test.afterAll(() => {
  cleanSalesOrders();
});

/** The app called `name` opened from «Mis apps». */
async function fromMyApps(page: Page, name: string): Promise<void> {
  const apps = await openApps(page);
  await apps.locator('[data-testid=apps-launcher-app]', { hasText: name }).click();
}

for (const { label: width, ...viewport } of THREE_SIZES) {
  test(`a new order discarded on the way out through «Mis apps» is gone on opening Sales orders again, at ${width}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const { context, page } = await signedInSpanish(browser, { ...viewport }, '/sales_order/new');
    await saveSessionForTheSweep(context);
    const shop = await shopFor(context, `left-${width}-${Date.now().toString(36)}`);
    await page.goto(`${A}/sales_order/new`);
    await pickBar(page, shop);
    await typeBoxes(page, shop, 3);

    await fromMyApps(page, 'Impuestos');
    await question(page).locator('.ep-form-modal__submit').click();
    await page.waitForURL(/\/tax\//);
    await fromMyApps(page, 'Pedidos de venta');
    await page.waitForURL(/\/sales_order\/new$/);

    await expect(hook(page, 'sales-order-customers-search')).toBeVisible();
    await expect(hook(page, 'sales-order-customer-name')).toHaveCount(0);
    await snapOrder(page, `F01-after-discarded-order-${width}`);
    await pickBar(page, shop);
    await expect(shown(page).locator(`[data-testid=sales-order-line-${shop.beer.id}]`)).toHaveCount(0);
    await expect(hook(page, `sales-order-product-${shop.beer.id}-quantity-field`)).toHaveValue('0');
    await context.close();
  });
}
